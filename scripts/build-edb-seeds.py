#!/usr/bin/env python3
"""Build the EDB theme seed pack from the KS1-4 workbook.

Reads data/edb/wordlist_KS1-4.xlsx, writes data/edb/index.json, and emits
src/seeds/edb/*.ts. WordNet under data/edb/wordnet is a local gloss source.

The TSV at data/edb/zh-glosses.tsv is the source of truth for public theme decks.
Each row is word, pos, zh. A meaning is one to three Chinese glosses, joined with " / ".

  python3 scripts/build-edb-seeds.py --glosses-only   # repair the TSV only
  python3 scripts/build-edb-seeds.py                  # emit seed modules from the TSV
"""

from __future__ import annotations

import argparse
import csv
import json
import re
import zipfile
import xml.etree.ElementTree as ET
from collections import defaultdict, deque
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "data" / "edb" / "wordlist_KS1-4.xlsx"
INDEX_PATH = ROOT / "data" / "edb" / "index.json"
WORDNET = ROOT / "data" / "edb" / "wordnet"
CEDICT = ROOT / "data" / "edb" / "cedict.txt"
GLOSS_PATH = ROOT / "data" / "edb" / "zh-glosses.tsv"
OUT_DIR = ROOT / "src" / "seeds" / "edb"
DICT_WORDS = Path("/usr/share/dict/words")
GLOSS_FIELDS = (
    "word",
    "pos",
    "zh",
)
COLLOQUIAL_BITS = ("瞎子",)
GLOSS_STATUSES = {"proposed", "reviewed"}
MAX_ZH = 3
ZH_JOIN = " / "
TSV_POS = {
    "noun",
    "verb",
    "adjective",
    "adverb",
    "number",
    "word",
    "determiner",
    "preposition",
    "pronoun",
    "conjunction",
    "article",
    "prefix",
}
WORD_ALIASES = {
    "neon light": "neon",
}
# Produce, ingredients, and table food currently sitting in Science.
FOOD_TO_CULTURE = {
    "apricot",
    "avocado",
    "banana",
    "bean",
    "berry",
    "cabbage",
    "carrot",
    "chestnut",
    "cherry",
    "chicken",
    "clam",
    "coconut",
    "corn",
    "cucumber",
    "currant",
    "cuttlefish",
    "durian",
    "egg",
    "fresh",
    "fruit",
    "grape",
    "grapefruit",
    "lobster",
    "onion",
    "papaya",
    "peach",
    "pepper",
    "pineapple",
    "plum",
    "potato",
    "prawn",
    "pumpkin",
    "salmon",
    "shrimp",
    "squid",
    "straw",
    "turkey",
    "turnip",
    "vegetable",
    "watermelon",
    "wheat",
}

NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}

THEMES = {
    "101": ("science", "Science", "Living things, materials, nature, and how the physical world works."),
    "102": ("society", "Society", "Law, government, history, and public life."),
    "103": ("fiction", "Fiction", "Belief, myth, imagination, and stories beyond ordinary life."),
    "104": ("school", "School and learning", "Classroom language, study habits, and the work of learning."),
    "105": ("work", "Work", "Jobs, organisations, money, media, and tools of working life."),
    "106": ("travel", "Travel and leisure", "Food, clothes, sport, music, journeys, and free time."),
    "107": ("time", "Time and places", "Places, directions, dates, schedules, and the language of location."),
    "108": ("culture", "People and cultures", "People, relationships, feelings, the body, and social life."),
    "109": ("home", "Home, health and safety", "Home life, illness, hygiene, accidents, and staying safe."),
    "110": ("describing", "Describing things", "Materials, measures, shapes, colours, quality, and condition."),
}

THEME_ORDER = ["101", "102", "103", "104", "105", "106", "107", "108", "109", "110"]
TOPIC = set(THEME_ORDER) - {"110"}

POS_LABEL = {
    "Nouns": "noun",
    "Verbs": "verb",
    "Adjectives": "adjective",
    "Adverbs": "adverb",
    "Prepositions": "preposition",
    "Prefixes": "prefix",
    "Pronouns": "pronoun",
    "Conjunctions": "conjunction",
    "Articles": "article",
    "Determiners": "determiner",
    "Numbers": "number",
    "Others": "word",
}

WN_POS = {
    "noun": "n",
    "verb": "v",
    "adjective": "a",
    "adverb": "r",
}

FUNCTION_WORDS = {
    "a", "an", "the", "and", "or", "but", "if", "of", "to", "in", "on", "at", "by",
    "for", "with", "from", "as", "is", "are", "was", "were", "be", "been", "being",
    "am", "do", "does", "did", "have", "has", "had", "will", "would", "shall",
    "should", "can", "could", "may", "might", "must", "i", "you", "he", "she",
    "it", "we", "they", "me", "him", "her", "us", "them", "my", "your", "his",
    "its", "our", "their", "this", "that", "these", "those", "who", "whom",
    "whose", "which", "what", "where", "when", "why", "how", "not", "no", "yes",
}

GRAMMAR_TERMS = {
    "adjective", "adverb", "antonym", "article", "conjunction", "determiner",
    "grammar", "noun", "plural", "prefix", "preposition", "pronoun", "punctuation",
    "sentence", "singular", "suffix", "synonym", "tense", "verb", "vowel",
    "consonant", "abbreviation",
}

KEYWORDS = {
    "101": {
        "animal", "plant", "tree", "leaf", "seed", "soil", "water", "air", "earth",
        "weather", "climate", "season", "energy", "atom", "cell", "species", "ocean",
        "river", "forest", "insect", "bird", "fish", "mammal", "chemical", "metal",
        "planet", "star", "space", "biology", "science", "nature", "environment",
        "temperature", "oxygen", "carbon", "electric", "magnet", "gravity", "fossil",
        "habitat", "species", "microscope", "laboratory", "experiment", "digital",
        "computer", "software", "internet", "machine", "engine", "battery",
    },
    "102": {
        "law", "court", "judge", "vote", "election", "government", "minister",
        "president", "parliament", "policy", "war", "army", "peace", "treaty",
        "history", "empire", "nation", "citizen", "rights", "prison", "crime",
        "police", "tax", "border", "republic", "democracy", "protest", "council",
    },
    "103": {
        "god", "church", "temple", "pray", "faith", "soul", "spirit", "ghost",
        "magic", "myth", "legend", "dragon", "angel", "heaven", "hell", "holy",
        "religion", "belief", "fantasy", "fairy", "witch", "monster", "miracle",
        "worship", "sacred", "buddha", "christian", "islam", "mosque",
    },
    "104": {
        "school", "class", "lesson", "teacher", "student", "pupil", "exam",
        "homework", "study", "learn", "read", "write", "book", "pencil", "paper",
        "library", "subject", "grade", "mark", "essay", "project", "campus",
        "university", "college", "course", "lecture", "dictionary", "notebook",
    },
    "105": {
        "job", "work", "office", "company", "manager", "salary", "wage", "career",
        "business", "market", "trade", "money", "bank", "price", "cost", "profit",
        "factory", "worker", "staff", "meeting", "interview", "contract", "media",
        "news", "radio", "television", "newspaper", "advert", "tool", "machine",
    },
    "106": {
        "travel", "trip", "holiday", "hotel", "airport", "train", "bus", "ticket",
        "food", "drink", "meal", "restaurant", "sport", "game", "music", "film",
        "movie", "hobby", "toy", "clothes", "shirt", "dress", "shoe", "party",
        "festival", "beach", "camp", "swim", "dance", "song", "art", "theatre",
    },
    "107": {
        "time", "day", "week", "month", "year", "hour", "minute", "clock",
        "calendar", "date", "morning", "evening", "night", "today", "tomorrow",
        "yesterday", "place", "city", "town", "village", "street", "road", "map",
        "north", "south", "east", "west", "left", "right", "near", "far", "here",
        "there", "building", "bridge", "park", "country", "island",
    },
    "108": {
        "people", "person", "family", "friend", "mother", "father", "child",
        "parent", "name", "age", "body", "face", "hand", "eye", "heart", "feel",
        "happy", "sad", "angry", "afraid", "love", "kind", "proud", "shy",
        "society", "community", "neighbour", "neighbor", "relationship", "emotion",
        "appearance", "hair", "smile", "voice",
    },
    "109": {
        "home", "house", "room", "kitchen", "bed", "chair", "table", "door",
        "window", "health", "doctor", "nurse", "hospital", "illness", "pain",
        "fever", "medicine", "accident", "danger", "safe", "fire", "wash",
        "clean", "soap", "tooth", "bath", "injury", "blood", "disease", "hygiene",
    },
    "110": {
        "colour", "color", "shape", "size", "big", "small", "long", "short",
        "round", "square", "circle", "number", "measure", "metre", "meter",
        "weight", "heavy", "light", "material", "wood", "glass", "plastic",
        "soft", "hard", "smooth", "rough", "bright", "dark", "quality",
    },
}

MODERN = {
    "101": [
        ("smartphone", "noun", "Lv 2", "a mobile phone that can run apps and use the internet", "Most students carry a ___ to class.", "smartphone app, mobile phone", "a smartphone screen"),
        ("app", "noun", "Lv 2", "a small program used on a phone or computer", "She opened an ___ to check the weather.", "application, apps", "a weather app"),
        ("climate change", "noun", "Lv 3", "a long-term shift in the earth's weather patterns", "The project explains how ___ affects coastal towns.", "global warming, climate", "climate change evidence"),
        ("recycling", "noun", "Lv 2", "the process of turning used materials into something new", "The school started ___ for paper and plastic.", "recycle, recyclable", "recycling bin"),
        ("renewable", "adjective", "Lv 4", "able to be replaced naturally, such as wind or solar power", "The town invested in ___ energy.", "renew, renewable energy", "renewable energy"),
        ("vaccine", "noun", "Lv 3", "a substance that helps the body resist a disease", "The clinic offered a flu ___ before winter.", "vaccinate, vaccination", "a flu vaccine"),
        ("wifi", "noun", "Lv 2", "a wireless way to connect a device to the internet", "The library ___ was slow during lunch.", "wireless, internet", "wifi password"),
        ("laptop", "noun", "Lv 2", "a portable computer that folds shut", "He typed the report on a ___.", "notebook computer, computer", "a school laptop"),
        ("biodiversity", "noun", "Lv 5", "the variety of living things in a place", "The park protects local ___.", "diverse, diversity", "biodiversity loss"),
        ("microplastic", "noun", "Lv 5", "a tiny piece of plastic that pollutes water or soil", "Scientists found ___ in the river sample.", "plastic, pollution", "microplastic pollution"),
        ("solar panel", "noun", "Lv 3", "a device that turns sunlight into electricity", "The roof has a ___ facing south.", "solar, panel", "a solar panel"),
        ("genome", "noun", "Lv 5", "the complete set of genetic material in a living thing", "The lab mapped the plant ___.", "gene, genetic", "the human genome"),
    ],
    "102": [
        ("fact-check", "verb", "Lv 4", "to check whether a public claim is true", "Editors ___ a statement before it is published.", "fact, check", "fact-check a claim"),
        ("misinformation", "noun", "Lv 4", "false information spread without a careful check", "The talk warned students about online ___.", "information, disinformation", "online misinformation"),
        ("whistleblower", "noun", "Lv 5", "a person who reports wrongdoing inside an organisation", "The report protected the ___ who spoke up.", "whistle, report", "a whistleblower report"),
        ("referendum", "noun", "Lv 4", "a public vote on one important question", "The city held a ___ on the new park.", "vote, election", "hold a referendum"),
        ("cybersecurity", "noun", "Lv 4", "protection of computers and data from attack", "The office reviewed its ___ rules.", "cyber, security", "cybersecurity rules"),
        ("geopolitics", "noun", "Lv 5", "the way geography shapes power between countries", "The essay linked trade routes with ___.", "politics, geography", "regional geopolitics"),
        ("sanction", "noun", "Lv 5", "an official penalty used to pressure a country or group", "The council discussed a trade ___.", "penalty, ban", "a trade sanction"),
        ("transparency", "noun", "Lv 4", "the quality of being open about decisions and records", "Residents asked for more ___ in the budget.", "transparent, openness", "budget transparency"),
        ("advocacy", "noun", "Lv 4", "public support for a cause or group", "Student ___ helped change the lunch policy.", "advocate, support", "public advocacy"),
        ("ballot", "noun", "Lv 3", "a paper or system used to cast a vote", "Each voter received a ___.", "vote, voting", "cast a ballot"),
    ],
    "103": [
        ("multiverse", "noun", "Lv 4", "a set of many possible worlds beyond one universe", "The story imagines travel across the ___.", "universe, worlds", "a parallel multiverse"),
        ("avatar", "noun", "Lv 3", "a figure that stands for a person in a story or online world", "She chose an ___ for the reading game.", "character, figure", "a game avatar"),
        ("fan fiction", "noun", "Lv 3", "stories written by fans using characters from an existing work", "The club shared ___ based on the novel.", "fan, fiction", "write fan fiction"),
        ("worldbuilding", "noun", "Lv 4", "the work of inventing a detailed fictional world", "The workshop focused on ___ for the fantasy tale.", "world, building", "fantasy worldbuilding"),
        ("folklore", "noun", "Lv 3", "traditional stories and beliefs of a community", "The unit compared local ___ with the novel.", "folk, legend", "local folklore"),
        ("oracle", "noun", "Lv 4", "a person or place believed to give wise or prophetic answers", "In the myth, the hero asked the ___.", "prophecy, prophet", "consult an oracle"),
        ("afterlife", "noun", "Lv 3", "a life believed to continue after death", "The poem imagines an ___ beyond the sea.", "after, life", "belief in an afterlife"),
        ("enchanted", "adjective", "Lv 3", "filled with magic or wonder", "They entered an ___ forest in the tale.", "enchant, magic", "an enchanted forest"),
        ("mythical", "adjective", "Lv 3", "coming from myth rather than ordinary history", "The mural shows a ___ bird.", "myth, legend", "a mythical creature"),
        ("spirituality", "noun", "Lv 4", "a personal sense of meaning, faith, or inner life", "The essay treated ___ as a private search.", "spiritual, spirit", "personal spirituality"),
    ],
    "104": [
        ("online lesson", "noun", "Lv 2", "a class taught through the internet", "The ___ started at nine on Monday.", "online, lesson", "join an online lesson"),
        ("plagiarism", "noun", "Lv 4", "using someone else's work as if it were your own", "The guide explains why ___ is unfair.", "plagiarise, copy", "avoid plagiarism"),
        ("citation", "noun", "Lv 4", "a note that shows where an idea or quotation came from", "Each source needs a clear ___.", "cite, reference", "add a citation"),
        ("rubric", "noun", "Lv 4", "a scoring guide that lists what good work should show", "The teacher shared the essay ___.", "criteria, marking", "a marking rubric"),
        ("webinar", "noun", "Lv 3", "a talk or lesson given live on the internet", "The science ___ lasted forty minutes.", "seminar, online", "attend a webinar"),
        ("flashcard", "noun", "Lv 2", "a small card used to practise a word or fact", "She reviewed each ___ before the quiz.", "card, revision", "a vocabulary flashcard"),
        ("peer review", "noun", "Lv 4", "feedback given by classmates on a piece of work", "The draft improved after ___.", "peer, review", "peer review notes"),
        ("learning platform", "noun", "Lv 3", "an online place where lessons and homework are shared", "Homework is posted on the ___.", "platform, online", "the learning platform"),
        ("screenshot", "noun", "Lv 2", "an image of what is shown on a screen", "He saved a ___ of the instructions.", "screen, image", "take a screenshot"),
        ("subtitle", "noun", "Lv 3", "words shown on screen for speech in a video", "She turned on the English ___.", "caption, title", "English subtitles"),
        ("podcast", "noun", "Lv 3", "an audio programme that people can download or stream", "The class listened to a history ___.", "audio, broadcast", "a history podcast"),
    ],
    "105": [
        ("remote work", "noun", "Lv 3", "paid work done away from the usual office", "___ became common for many office jobs.", "remote, work", "remote work policy"),
        ("startup", "noun", "Lv 3", "a new company, often built around one idea", "The ___ hired two designers this year.", "start-up, company", "a small startup"),
        ("freelance", "adjective", "Lv 3", "working independently for different clients", "She took ___ design jobs after college.", "freelancer, independent", "freelance work"),
        ("livestream", "noun", "Lv 3", "a live video broadcast on the internet", "The shop announced a sale during a ___.", "stream, live", "watch a livestream"),
        ("influencer", "noun", "Lv 3", "a person who shapes what followers buy or notice online", "The brand paid an ___ to review the bag.", "influence, creator", "a social media influencer"),
        ("gig economy", "noun", "Lv 4", "work made of short jobs rather than one steady post", "The article explains the ___.", "gig, economy", "the gig economy"),
        ("spreadsheet", "noun", "Lv 3", "a table used to organise numbers and records", "He updated the budget ___.", "sheet, table", "a budget spreadsheet"),
        ("deadline reminder", "noun", "Lv 3", "a notice that a due date is approaching", "The app sent a ___ on Thursday.", "deadline, reminder", "a deadline reminder"),
        ("coworking", "noun", "Lv 4", "shared office space used by people from different jobs", "She booked a desk at a ___ studio.", "cowork, office", "a coworking space"),
        ("e-commerce", "noun", "Lv 3", "buying and selling goods on the internet", "The shop grew through ___.", "commerce, online", "e-commerce sales"),
        ("QR code", "noun", "Lv 2", "a square code that a phone can scan for a link", "Scan the ___ to open the menu.", "code, scan", "scan a QR code"),
    ],
    "106": [
        ("streaming", "noun", "Lv 2", "watching or listening to media as it is delivered online", "___ made the concert easy to join from home.", "stream, online", "music streaming"),
        ("rideshare", "noun", "Lv 3", "a car trip arranged through an app and shared or hired", "They booked a ___ to the station.", "ride, share", "book a rideshare"),
        ("staycation", "noun", "Lv 3", "a holiday spent at home or near home", "The family planned a ___ in the city.", "stay, vacation", "a summer staycation"),
        ("food delivery", "noun", "Lv 2", "a service that brings a meal to your door", "___ arrived before the film started.", "delivery, takeaway", "order food delivery"),
        ("binge-watch", "verb", "Lv 3", "to watch many episodes of a show in one sitting", "They ___ the series over the weekend.", "binge, watch", "binge-watch a series"),
        ("playlist", "noun", "Lv 2", "a chosen list of songs or videos", "She made a ___ for the bus ride.", "play, list", "a travel playlist"),
        ("esports", "noun", "Lv 3", "organised competitive video gaming", "The school club followed the ___ finals.", "sport, gaming", "an esports match"),
        ("vlog", "noun", "Lv 3", "a video diary posted online", "His travel ___ showed the night market.", "video, blog", "a travel vlog"),
        ("budget airline", "noun", "Lv 3", "an airline that sells cheaper seats with fewer extras", "They flew on a ___ to Osaka.", "budget, airline", "a budget airline"),
        ("street food", "noun", "Lv 2", "food sold from a stall or cart", "The market is famous for ___.", "street, food", "try street food"),
        ("athleisure", "noun", "Lv 4", "casual clothes designed for both sport and daily wear", "The shop window showed new ___.", "athletic, leisure", "athleisure wear"),
    ],
    "107": [
        ("time zone", "noun", "Lv 3", "a region that shares the same clock time", "The call was hard because of the ___.", "time, zone", "a different time zone"),
        ("GPS", "noun", "Lv 2", "a system that shows location using satellites", "The ___ guided them to the museum.", "navigation, location", "GPS directions"),
        ("drop-off", "noun", "Lv 2", "a place or time for leaving someone or something", "The ___ is outside the main gate.", "drop, off", "school drop-off"),
        ("city centre", "noun", "Lv 2", "the main central area of a city", "The library stands in the ___.", "city, centre", "the city centre"),
        ("high-speed rail", "noun", "Lv 3", "a railway built for very fast trains", "___ cut the journey to two hours.", "rail, train", "high-speed rail"),
        ("landmark", "noun", "Lv 3", "a well-known place that helps people recognise an area", "The clock tower is a local ___.", "land, mark", "a city landmark"),
        ("suburb", "noun", "Lv 3", "a residential area on the edge of a city", "They moved to a quiet ___.", "suburban, town", "a quiet suburb"),
        ("timeline", "noun", "Lv 3", "a line or list that shows events in time order", "The class drew a ___ of the trip.", "time, line", "a project timeline"),
        ("deadline", "noun", "Lv 3", "the latest time by which something must be done", "The ___ for the form is Friday.", "due date, time limit", "meet a deadline"),
        ("venue", "noun", "Lv 3", "the place where an event happens", "The concert ___ opens at six.", "place, location", "the concert venue"),
    ],
    "108": [
        ("social media", "noun", "Lv 2", "websites and apps where people share posts and messages", "___ can spread news very quickly.", "social, media", "social media post"),
        ("cyberbullying", "noun", "Lv 3", "bullying that happens through messages or online posts", "The talk explained how to report ___.", "bully, online", "report cyberbullying"),
        ("wellbeing", "noun", "Lv 3", "the state of being healthy, safe, and content", "Sleep is part of student ___.", "well-being, health", "mental wellbeing"),
        ("selfie", "noun", "Lv 2", "a photo that a person takes of themselves", "They took a ___ beside the harbour.", "photo, self", "take a selfie"),
        ("emoji", "noun", "Lv 2", "a small picture used in messages to show feeling or an object", "She added an ___ to the thank-you note.", "emoticon, symbol", "a smiling emoji"),
        ("username", "noun", "Lv 2", "the name a person uses to sign in to a service", "Choose a ___ that is easy to remember.", "user, name", "create a username"),
        ("profile", "noun", "Lv 3", "a page that shows who a person is on a site or app", "His ___ lists the clubs he joined.", "account, page", "a student profile"),
        ("ally", "noun", "Lv 3", "a person who supports another person or group", "A good friend can be an ___ in a hard week.", "support, supporter", "an ally at school"),
        ("stereotype", "noun", "Lv 4", "a fixed and too-simple idea about a group of people", "The essay challenged a common ___.", "bias, label", "challenge a stereotype"),
        ("empathy", "noun", "Lv 4", "the ability to understand how another person feels", "Listening well is a form of ___.", "empathetic, understanding", "show empathy"),
        ("identity", "noun", "Lv 3", "who a person is, including name, background, and sense of self", "The project asked students to describe their ___.", "identify, self", "personal identity"),
    ],
    "109": [
        ("hand sanitiser", "noun", "Lv 2", "a liquid or gel used to clean the hands", "Keep ___ beside the classroom door.", "sanitise, hygiene", "hand sanitiser"),
        ("face mask", "noun", "Lv 2", "a covering worn over the nose and mouth", "She packed a ___ for the crowded train.", "mask, face", "wear a face mask"),
        ("mental health", "noun", "Lv 3", "the health of a person's mind and feelings", "The school added a ___ support hour.", "mental, health", "mental health support"),
        ("food delivery", "noun", "Lv 2", "a meal brought to the home by a service", "___ saved time on a busy evening.", "delivery, takeaway", "order food delivery"),
        ("smoke alarm", "noun", "Lv 2", "a device that sounds when it detects smoke", "Test the ___ once a month.", "smoke, alarm", "a smoke alarm"),
        ("first aid", "noun", "Lv 2", "simple care given before a doctor can help", "The coach kept a ___ kit in the hall.", "aid, emergency", "a first aid kit"),
        ("allergy", "noun", "Lv 3", "a harmful reaction to a food, plant, or other substance", "The form asks about any food ___.", "allergic, reaction", "a food allergy"),
        ("hydration", "noun", "Lv 3", "the state of having enough water in the body", "___ matters during sports day.", "hydrate, water", "good hydration"),
        ("screen time", "noun", "Lv 2", "time spent looking at a phone, tablet, or computer", "The family agreed a limit on ___.", "screen, time", "limit screen time"),
        ("reusable bottle", "noun", "Lv 2", "a bottle that can be filled and used again", "Bring a ___ to school.", "reuse, bottle", "a reusable bottle"),
        ("air purifier", "noun", "Lv 3", "a machine that cleans dust and particles from indoor air", "The ___ runs quietly in the bedroom.", "purify, air", "an air purifier"),
    ],
    "110": [
        ("pixel", "noun", "Lv 3", "one tiny dot of colour that makes up a digital image", "Zoom in and each ___ becomes visible.", "image, dot", "a single pixel"),
        ("touchscreen", "noun", "Lv 2", "a screen that responds to the touch of a finger", "The ___ made the map easy to move.", "touch, screen", "a touchscreen"),
        ("wireless", "adjective", "Lv 2", "working without a physical cable", "The ___ speaker sat on the desk.", "wire, cordless", "a wireless speaker"),
        ("portable", "adjective", "Lv 3", "easy to carry from place to place", "She packed a ___ charger.", "port, carry", "a portable charger"),
        ("compact", "adjective", "Lv 3", "small and arranged to take little space", "The ___ camera fitted in her pocket.", "small, neat", "a compact camera"),
        ("durable", "adjective", "Lv 3", "able to last a long time without breaking", "The bag is ___ enough for daily travel.", "durability, strong", "durable material"),
        ("transparent", "adjective", "Lv 3", "clear enough to see through", "The ___ lid showed the fruit inside.", "transparency, clear", "a transparent lid"),
        ("matte", "adjective", "Lv 4", "having a dull surface without shine", "The photo paper has a ___ finish.", "matt, dull", "a matte finish"),
        ("neon", "adjective", "Lv 3", "very bright, as if glowing", "The sign used ___ letters.", "bright, glowing", "neon colour"),
        ("minimal", "adjective", "Lv 4", "as small or simple as possible", "The design uses ___ decoration.", "minimum, simple", "minimal design"),
        ("oversized", "adjective", "Lv 3", "larger than the usual size", "He wore an ___ jacket.", "oversize, large", "an oversized jacket"),
    ],
}

BRITISH = [
    (r"\bcolor\b", "colour"),
    (r"\bcolors\b", "colours"),
    (r"\borganize\b", "organise"),
    (r"\borganized\b", "organised"),
    (r"\borganization\b", "organisation"),
    (r"\bcenter\b", "centre"),
    (r"\btheater\b", "theatre"),
    (r"\bmeter\b", "metre"),
    (r"\bliter\b", "litre"),
    (r"\bdefense\b", "defence"),
    (r"\boffense\b", "offence"),
    (r"\bgray\b", "grey"),
    (r"\btraveled\b", "travelled"),
    (r"\btraveling\b", "travelling"),
    (r"\bjewelry\b", "jewellery"),
    (r"\bfavor\b", "favour"),
    (r"\bfavorite\b", "favourite"),
    (r"\bbehavior\b", "behaviour"),
    (r"\blabor\b", "labour"),
    (r"\bhonor\b", "honour"),
    (r"\bneighbor\b", "neighbour"),
    (r"\bneighbors\b", "neighbours"),
]

AMERICAN_LOOKUP = {
    "colour": "color",
    "organise": "organize",
    "organised": "organized",
    "organisation": "organization",
    "centre": "center",
    "theatre": "theater",
    "metre": "meter",
    "litre": "liter",
    "defence": "defense",
    "offence": "offense",
    "grey": "gray",
    "travelled": "traveled",
    "travelling": "traveling",
    "jewellery": "jewelry",
    "favour": "favor",
    "favourite": "favorite",
    "behaviour": "behavior",
    "labour": "labor",
    "honour": "honor",
    "neighbour": "neighbor",
    "programme": "program",
    "practise": "practice",
    "cheque": "check",
    "tyre": "tire",
    "aluminium": "aluminum",
    "aeroplane": "airplane",
    "yoghurt": "yogurt",
    "licence": "license",
    "analyse": "analyze",
    "civilised": "civilized",
    "capitalise": "capitalize",
    "draught": "draft",
    "pyjamas": "pajamas",
    "grey": "gray",
}


def colrow(cell_ref: str) -> tuple[int, int]:
    match = re.match(r"([A-Z]+)(\d+)", cell_ref)
    if not match:
        return 0, 0
    col, row = match.group(1), int(match.group(2))
    n = 0
    for ch in col:
        n = n * 26 + (ord(ch) - 64)
    return n, row


def load_workbook(path: Path) -> dict[str, list[dict[str, str]]]:
    with zipfile.ZipFile(path) as z:
        root = ET.fromstring(z.read("xl/sharedStrings.xml"))
        strings = ["".join(t.text or "" for t in si.findall(".//m:t", NS)) for si in root.findall("m:si", NS)]

        def load_sheet(target: str) -> list[dict[str, str]]:
            sroot = ET.fromstring(z.read("xl/" + target))
            rows: dict[int, dict[int, str]] = defaultdict(dict)
            maxc = 0
            for cell in sroot.findall(".//m:c", NS):
                ref = cell.attrib.get("r")
                if not ref:
                    continue
                col, row = colrow(ref)
                maxc = max(maxc, col)
                kind = cell.attrib.get("t")
                value_el = cell.find("m:v", NS)
                if kind == "s" and value_el is not None and value_el.text is not None:
                    val = strings[int(value_el.text)]
                elif value_el is not None:
                    val = value_el.text or ""
                else:
                    val = ""
                rows[row][col] = val
            headers = [rows[1].get(c, "") for c in range(1, maxc + 1)]
            out = []
            for r in sorted(rows):
                if r == 1:
                    continue
                out.append({headers[i]: rows[r].get(i + 1, "") for i in range(len(headers))})
            return out

        return {
            "alpha": load_sheet("worksheets/sheet1.xml"),
            "related": load_sheet("worksheets/sheet2.xml"),
            "categories": load_sheet("worksheets/sheet3.xml"),
            "examples": load_sheet("worksheets/sheet4.xml"),
            "poslist": load_sheet("worksheets/sheet5.xml"),
            "wordlist": load_sheet("worksheets/sheet6.xml"),
            "wordlistcat": load_sheet("worksheets/sheet7.xml"),
        }


def display_word(source: str) -> str:
    text = source.strip()
    text = re.sub(r"\s+\d+$", "", text)
    text = re.sub(r"(\D)\d+$", r"\1", text)
    return text.strip()


def sense_number(source: str) -> int:
    match = re.search(r"(\d+)$", source.strip())
    return int(match.group(1)) if match else 1


def is_prefix(word: str) -> bool:
    return word.endswith("-") or word.startswith("-")


def clean_related(form: str) -> str:
    return display_word(form).replace("_", " ")


def load_wordnet() -> tuple[dict[str, dict[str, list[str]]], dict[tuple[str, str], dict]]:
    indexes: dict[str, dict[str, list[str]]] = {"n": {}, "v": {}, "a": {}, "r": {}}
    files = {"n": "index.noun", "v": "index.verb", "a": "index.adj", "r": "index.adv"}
    data_files = {"n": "data.noun", "v": "data.verb", "a": "data.adj", "r": "data.adv"}
    for pos, name in files.items():
        path = WORDNET / name
        if not path.exists():
            continue
        with path.open(encoding="utf-8", errors="replace") as handle:
            for line in handle:
                if not line or line.startswith(" "):
                    continue
                parts = line.split()
                if len(parts) < 4:
                    continue
                lemma = parts[0].replace("_", " ")
                synset_count = int(parts[2])
                offsets = parts[-synset_count:]
                indexes[pos][lemma] = offsets

    synsets: dict[tuple[str, str], dict] = {}
    for pos, name in data_files.items():
        path = WORDNET / name
        if not path.exists():
            continue
        with path.open(encoding="utf-8", errors="replace") as handle:
            for line in handle:
                if not line or line.startswith(" "):
                    continue
                if "|" not in line:
                    continue
                head, gloss = line.split("|", 1)
                bits = head.split()
                if len(bits) < 4:
                    continue
                offset = bits[0]
                word_count = int(bits[3], 16)
                lemmas = []
                cursor = 4
                for _ in range(word_count):
                    lemmas.append(bits[cursor].replace("_", " "))
                    cursor += 2
                antonyms = []
                # pointers follow; keep antonyms marked by !
                rest = bits[cursor:]
                if rest:
                    try:
                        ptr_count = int(rest[0])
                    except ValueError:
                        ptr_count = 0
                    cursor_ptr = 1
                    for _ in range(ptr_count):
                        if cursor_ptr + 3 >= len(rest):
                            break
                        symbol = rest[cursor_ptr]
                        if symbol == "!":
                            antonyms.append(rest[cursor_ptr + 1])
                        cursor_ptr += 4
                synsets[(pos, offset)] = {
                    "lemmas": lemmas,
                    "gloss": gloss.strip(),
                    "antonyms": antonyms,
                }
    return indexes, synsets


def lookup_keys(word: str) -> list[str]:
    base = word.lower().strip()
    keys = [base, base.replace("-", " "), base.replace(" ", "_")]
    if base in AMERICAN_LOOKUP:
        keys.append(AMERICAN_LOOKUP[base])
    swapped = base.replace("our", "or").replace("ise", "ize").replace("isation", "ization")
    keys.append(swapped)
    if base.endswith("s") and len(base) > 3:
        keys.append(base[:-1])
    seen = []
    for key in keys:
        if key and key not in seen:
            seen.append(key)
    return seen


def wordnet_entry(indexes, synsets, word: str, pos: str, sense: int) -> dict | None:
    order = []
    preferred = WN_POS.get(pos)
    if preferred:
        order.append(preferred)
    for item in ("n", "v", "a", "r"):
        if item not in order:
            order.append(item)
    for key in lookup_keys(word):
        lookup = key.replace(" ", "_") if " " in key else key
        for wn_pos in order:
            offsets = indexes.get(wn_pos, {}).get(lookup) or indexes.get(wn_pos, {}).get(key)
            if not offsets:
                continue
            index = min(max(sense, 1), len(offsets)) - 1
            syn = synsets.get((wn_pos, offsets[index]))
            if syn:
                return {"pos": wn_pos, "syn": syn, "offsets": offsets, "index": index}
    return None


def british(text: str) -> str:
    out = text
    for pattern, repl in BRITISH:
        out = re.sub(pattern, repl, out, flags=re.IGNORECASE)
    return out


def clip_words(text: str, limit: int) -> str:
    words = text.split()
    if len(words) <= limit:
        return text.strip()
    return " ".join(words[:limit]).rstrip(" ,;:") 


def strip_word(text: str, word: str) -> str:
    if not word:
        return text
    pattern = re.compile(r"\b" + re.escape(word) + r"\b", re.IGNORECASE)
    cleaned = pattern.sub("", text)
    cleaned = re.sub(r"\s{2,}", " ", cleaned)
    cleaned = re.sub(r"\s+([,.;:])", r"\1", cleaned)
    return cleaned.strip(" ,;:-")


HAND_MEANINGS = {
    "sealion": "noun. a large sea mammal with flippers, related to the seal",
    "crunchy": "adjective. firm, and noisy when bitten",
    "criteria": "noun. the standards used to judge something",
    "versus": "preposition. against, when two sides are compared",
    "hairdryer": "noun. a tool that blows warm air to dry hair",
    "drowning": "noun. the act of dying because breathing is blocked under water",
    "mooncake": "noun. a round pastry eaten at the Mid-Autumn Festival",
    "sandcastle": "noun. a castle shape built from wet sand",
    "pork chop": "noun. a slice of pork cut from the rib",
    "showbiz": "noun. the business of entertainment",
    "monitress": "noun. a girl who helps the teacher keep order in class",
    "role-play": "noun. a classroom activity in which people act out a situation",
    "putonghua": "noun. the standard spoken form of Chinese, also called Mandarin",
    "beside": "preposition. at the side of someone or something",
    "into": "preposition. towards the inside of a place or thing",
    "onto": "preposition. to a position on the surface of something",
}


# Hong Kong-facing glosses for items the wordlist or a 2012 gap does not phrase the way CEDICT does.
HAND_ZH = {
    "app": "應用程式",
    "athleisure": "運動休閒服",
    "bauhinia": "洋紫荊",
    "binge-watch": "連續追看",
    "brow": "眉毛",
    "budget airline": "廉航",
    "centimetre": "厘米",
    "city centre": "市中心",
    "climate change": "氣候變化",
    "coconut": "椰子",
    "crocodile": "鱷魚",
    "currant": "葡萄乾",
    "cyberbullying": "網絡欺凌",
    "cybersecurity": "網絡安全",
    "deadline reminder": "限期提示",
    "drop-off": "落客處",
    "durian": "榴蓮",
    "e-mail": "電郵",
    "emoji": "表情符號",
    "esports": "電子競技",
    "eyelash": "眼睫毛",
    "face mask": "口罩",
    "fact-check": "事實查核",
    "fan fiction": "同人小說",
    "first aid": "急救",
    "food delivery": "外賣速遞",
    "forwards": "向前",
    "fourteen": "十四",
    "geopolitics": "地緣政治",
    "gig economy": "零工經濟",
    "grateful": "感激",
    "hand sanitiser": "搓手液",
    "high-speed rail": "高速鐵路",
    "hippo": "河馬",
    "humour": "幽默",
    "jolly": "快活",
    "learning platform": "學習平台",
    "livestream": "直播",
    "mental health": "心理健康",
    "mere": "僅僅",
    "microplastic": "微塑料",
    "millilitre": "毫升",
    "millimetre": "毫米",
    "misinformation": "錯誤資訊",
    "monitress": "女班長",
    "mooncake": "月餅",
    "mr": "先生",
    "ninth": "第九",
    "online lesson": "網課",
    "oversized": "過大",
    "peacock": "孔雀",
    "peer review": "同儕評閱",
    "petrol": "汽油",
    "podcast": "播客",
    "pork chop": "豬排",
    "putonghua": "普通話",
    "qr code": "二維碼",
    "referendum": "公投",
    "remote work": "遙距工作",
    "reusable bottle": "可重用水樽",
    "rideshare": "共乘",
    "role-play": "角色扮演",
    "sandcastle": "沙堡",
    "screenshot": "截圖",
    "screen time": "螢幕時間",
    "sealion": "海獅",
    "selfie": "自拍",
    "showbiz": "娛樂圈",
    "smartphone": "智能手機",
    "smoke alarm": "煙霧警報器",
    "social media": "社交媒體",
    "solar": "太陽的",
    "solar panel": "太陽能板",
    "startup": "初創公司",
    "staycation": "酒店度假",
    "street food": "街頭小食",
    "surname": "姓",
    "time zone": "時區",
    "touchscreen": "觸控螢幕",
    "twentieth": "第二十",
    "username": "用戶名",
    "vegetable": "蔬菜",
    "vlog": "影片日誌",
    "wellbeing": "身心健康",
    "whistleblower": "告密者",
    "vase": "花瓶",
    "wifi": "無線網絡",
    "wildlife": "野生動物",
    "worldbuilding": "世界觀建構",
    "abide": "遵守",
    "absent": "缺席",
    "accountable": "要負責",
    "advocacy": "倡議",
    "agony": "極度痛苦",
    "airways": "氣道",
    "answerable": "要交代",
    "bargain": "便宜貨",
    "behalf": "代表",
    "behave": "表現",
    "beware": "當心",
    "bible": "聖經",
    "bless": "祝福",
    "blink": "眨眼",
    "blurb": "簡介",
    "bowel": "腸",
    "bowling": "保齡球",
    "break": "小息",
    "buffalo": "水牛",
    "burglar": "竊賊",
    "cafe": "咖啡店",
    "capitalise": "利用",
    "caution": "小心",
    "challenge": "挑戰",
    "chimpanzee": "黑猩猩",
    "chic": "別緻",
    "civic": "公民的",
    "claim": "要求",
    "colloquial": "口語的",
    "compromise": "妥協",
    "cosy": "舒適",
    "coworking": "共用辦公",
    "credible": "可信",
    "cruise": "郵輪旅行",
    "crush": "迷戀",
    "curricular": "課程的",
    "cynical": "憤世嫉俗",
    "debit": "借記",
    "despair": "絕望",
    "diarrhoea": "腹瀉",
    "distract": "使分心",
    "downhill": "下坡",
    "drowning": "溺水",
    "enquiry": "查詢",
    "fax": "傳真",
    "filmmaker": "電影製作人",
    "freelance": "自由職業",
    "glasses": "眼鏡",
    "glossary": "詞彙表",
    "hairdryer": "風筒",
    "handout": "講義",
    "harbour": "海港",
    "headmistress": "女校長",
    "hockey": "曲棍球",
    "hotdog": "熱狗",
    "hydration": "補水",
    "into": "進入",
    "kilometre": "公里",
    "lorry": "貨車",
    "luxury": "奢侈",
    "mall": "商場",
    "meantime": "與此同時",
    "mock": "模擬",
    "moustache": "鬍子",
    "mythical": "神話中的",
    "onto": "在上面",
    "paperclip": "萬字夾",
    "parade": "遊行",
    "purchase": "購買",
    "remedy": "療法",
    "retail": "零售",
    "rumour": "謠言",
    "sharpener": "筆刨",
    "surprise": "驚喜",
    "temptation": "誘惑",
    "threat": "威脅",
    "treat": "對待",
    "tuck": "塞好",
    "valentine": "情人節",
    "versus": "對",
    "webinar": "網絡研討會",
    "weightlifting": "舉重",
}


def clean_zh_gloss(raw: str) -> str:
    text = raw.lower()
    text = re.sub(r"\([^)]*\)", " ", text)
    text = re.sub(r"\[[^\]]*\]", " ", text)
    text = re.sub(r"[^a-z0-9 '+-]", " ", text)
    return re.sub(r"\s+", " ", text).strip(" -")


def load_cedict() -> tuple[dict[str, list[tuple[str, bool]]], dict[str, int]]:
    index: dict[str, list[tuple[str, bool]]] = defaultdict(list)
    freq: dict[str, int] = defaultdict(int)
    if not CEDICT.exists():
        return index, freq
    line_re = re.compile(r"^(\S+)\s+\S+\s+\[[^\]]+\]\s+/(.+)/$")
    for line in CEDICT.read_text(encoding="utf-8").splitlines():
        if not line or line.startswith("#"):
            continue
        match = line_re.match(line)
        if not match:
            continue
        trad = match.group(1)
        glosses = []
        for part in match.group(2).split("/"):
            for piece in re.split(r"[;；]", part):
                gloss = clean_zh_gloss(piece)
                if gloss and gloss not in glosses:
                    glosses.append(gloss)
        if not glosses:
            continue
        first = glosses[0]
        if first.startswith("surname ") or first.startswith("variant of ") or first.startswith("old variant"):
            continue
        for index_at, gloss in enumerate(glosses):
            if len(gloss.split()) > 6:
                continue
            index[gloss].append((trad, index_at == 0))
        for char in trad:
            freq[char] += 1
    return index, freq


def spelling_forms(word: str) -> list[str]:
    base = word.lower().strip()
    forms = [base, base.replace("-", " "), base.replace(" ", "-"), base.replace("-", ""), base.replace(" ", "")]
    if base in AMERICAN_LOOKUP:
        forms.append(AMERICAN_LOOKUP[base])
    reverse = {value: key for key, value in AMERICAN_LOOKUP.items()}
    if base in reverse:
        forms.append(reverse[base])
    unique = []
    for form in forms:
        form = re.sub(r"\s+", " ", form).strip()
        if form and form not in unique:
            unique.append(form)
    return unique


def zh_keys(word: str, pos: str) -> list[str]:
    keys = []
    for form in spelling_forms(word):
        keys.append(form)
        if not form.endswith("s"):
            keys.append(form + "s")
            if len(form) > 2 and form.endswith("y") and form[-2] not in "aeiou":
                keys.append(form[:-1] + "ies")
            else:
                keys.append(form + "es")
        if pos in {"verb", "word"}:
            keys.append("to " + form)
    unique = []
    for key in keys:
        if key not in unique:
            unique.append(key)
    return unique


def propose_cedict(
    word: str, pos: str, index: dict[str, list[tuple[str, bool]]], freq: dict[str, int]
) -> tuple[str, list[str]]:
    found: list[tuple[str, bool]] = []
    for key in zh_keys(word, pos):
        found.extend(index.get(key, []))
        if found:
            break
    if not found:
        return "", []

    def everyday(trad: str) -> bool:
        return bool(trad) and all("\u4e00" <= char <= "\u9fff" for char in trad)

    short = [item for item in found if len(item[0]) <= 6 and everyday(item[0])]
    pool = short or [item for item in found if everyday(item[0])] or found

    def rank(item: tuple[str, bool]) -> tuple:
        trad, is_first = item
        length = len(trad)
        if length == 2:
            length_rank = 0
        elif length == 1:
            length_rank = 1
        elif length == 3:
            length_rank = 2
        else:
            length_rank = 2 + length
        colloquial = 1 if any(bit in trad for bit in COLLOQUIAL_BITS) else 0
        common = sum(freq.get(char, 0) for char in trad) / max(length, 1)
        return (colloquial, 0 if is_first else 1, length_rank, -common, trad)

    ordered: list[str] = []
    for trad, _is_first in sorted(pool, key=rank):
        if trad not in ordered:
            ordered.append(trad)
    return (ordered[0] if ordered else ""), ordered[:6]


def split_zh(value: str) -> list[str]:
    text = re.sub(r"\s+", " ", (value or "").strip())
    if not text:
        return []
    tokens = text.split(" ")
    if tokens[-1] in GLOSS_STATUSES:
        text = " ".join(tokens[:-1]).strip()
    if not text:
        return []
    parts: list[str] = []
    for raw in re.split(r"[/／]", text):
        item = raw.strip()
        if not item:
            continue
        bits = item.split(" ")
        if len(bits) == 2 and bits[0] == bits[1]:
            item = bits[0]
        if item not in parts:
            parts.append(item)
        if len(parts) == MAX_ZH:
            break
    return parts


def join_zh(parts: list[str]) -> str:
    unique: list[str] = []
    for item in parts:
        item = item.strip()
        if item and item not in unique:
            unique.append(item)
        if len(unique) == MAX_ZH:
            break
    return ZH_JOIN.join(unique)


def clean_zh(value: str) -> str:
    return join_zh(split_zh(value))


def format_meaning(zh: str) -> str:
    return clean_zh(zh)


def repair_tsv_fields(word: str, pos: str, zh: str) -> tuple[str, str, str]:
    word = (word or "").strip()
    pos = (pos or "").strip()
    zh = (zh or "").strip()
    pos_alt = "|".join(sorted(TSV_POS, key=len, reverse=True))
    if not pos:
        match = re.match(rf"^(.+?)\s+({pos_alt})\s+(.+)$", word)
        if match:
            word, pos, zh = match.group(1).strip(), match.group(2), match.group(3).strip()
    else:
        match = re.match(rf"^({pos_alt})\s+(.+)$", pos)
        if match:
            pos = match.group(1)
            extra = match.group(2).strip()
            if extra and not zh:
                zh = extra
    if pos not in TSV_POS:
        pos = "word"
    return word, pos, clean_zh(zh)


def normalize_gloss_row(row: dict[str, str]) -> dict[str, str]:
    word, pos, zh = repair_tsv_fields(row.get("word") or "", row.get("pos") or "", row.get("zh") or "")
    return {"word": word, "pos": pos, "zh": zh}


def pos_from_meaning(meaning: str, fallback: str = "word") -> str:
    label = meaning.split(".", 1)[0].strip().lower()
    if label in {"noun", "verb", "adjective", "adverb", "preposition", "pronoun", "word"}:
        return label
    return fallback or "word"


def gloss_key(word: str, pos: str) -> tuple[str, str]:
    return (word.lower().strip(), (pos or "word").strip().lower())


def gloss_flag(zh: str, candidates: list[str]) -> str:
    parts = split_zh(zh)
    if not parts:
        return "missing"
    for part in parts:
        if any(bit in part for bit in COLLOQUIAL_BITS):
            return "check"
        shorter = [item for item in candidates if 0 < len(item) < len(part)]
        if shorter and len(part) >= 3:
            return "check"
    return ""


def load_gloss_ledger() -> dict[tuple[str, str], dict[str, str]]:
    ledger: dict[tuple[str, str], dict[str, str]] = {}
    if not GLOSS_PATH.exists():
        return ledger
    with GLOSS_PATH.open(encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle, delimiter="\t")
        for raw in reader:
            if not raw or not (raw.get("word") or "").strip():
                continue
            row = {field: (raw.get(field) or "").strip() for field in GLOSS_FIELDS}
            row = normalize_gloss_row(row)
            if not row["word"]:
                continue
            ledger[gloss_key(row["word"], row["pos"])] = row
    return ledger


def save_gloss_ledger(ledger: dict[tuple[str, str], dict[str, str]], order: list[tuple[str, str]]) -> None:
    seen: set[tuple[str, str]] = set()
    rows: list[dict[str, str]] = []
    for key in order:
        row = ledger.get(key)
        if not row or key in seen:
            continue
        rows.append(row)
        seen.add(key)
    leftovers = [row for key, row in ledger.items() if key not in seen]
    leftovers.sort(key=lambda row: (row.get("word", ""), row.get("pos", "")))
    rows.extend(leftovers)
    with GLOSS_PATH.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(GLOSS_FIELDS), delimiter="\t", lineterminator="\n")
        writer.writeheader()
        for row in rows:
            writer.writerow({field: row.get(field, "") for field in GLOSS_FIELDS})


def resolve_gloss(
    ledger: dict[tuple[str, str], dict[str, str]],
    word: str,
    pos: str,
    cedict_zh: str,
    refresh_proposed: bool,
) -> str:
    key = gloss_key(word, pos)
    hand = clean_zh(HAND_ZH.get(word.lower().strip(), ""))
    engine = hand or clean_zh(cedict_zh)
    row = ledger.get(key)
    old_zh = clean_zh(row.get("zh", "")) if row else ""
    zh = engine if (not old_zh or refresh_proposed) else old_zh
    ledger[key] = {"word": word, "pos": pos, "zh": zh}
    return zh


def meaning_from(word: str, pos: str, entry: dict | None, theme_title: str, hint: str, common: set[str] | None = None) -> str:
    label = pos or "word"
    if entry:
        gloss = entry["syn"]["gloss"]
        gloss = gloss.split(";")[0]
        gloss = re.sub(r"\([^)]*\)", "", gloss)
        gloss = re.sub(r'"[^"]*"', "", gloss)
        gloss = gloss.replace("_", " ")
        gloss = re.sub(r"\s+", " ", gloss).strip(" .")
        gloss = strip_word(gloss, word)
        gloss = british(gloss)
        syns = []
        for lemma in entry["syn"]["lemmas"]:
            clean = lemma.replace("_", " ")
            if clean.lower() != word.lower() and clean.lower() not in syns:
                syns.append(clean)
        gloss = clip_words(gloss, 16)
        if gloss:
            lead = gloss[0].lower() + gloss[1:] if gloss else gloss
            lead = re.sub(r"^any of several ", "", lead)
            lead = re.sub(r"^any of the ", "", lead)
            lead = re.sub(r"^any of numerous ", "", lead)
            lead = re.sub(r"^the act of ", "the action of ", lead)
            close = ""
            for syn in syns:
                if common and syn.lower() in common and syn.lower() != word.lower():
                    close = syn
                    break
            if label == "verb" and not lead.startswith("to "):
                lead = "to " + lead
            if close:
                text = f"{label}. {lead}; also called {close}"
            else:
                text = f"{label}. {lead}"
            text = strip_word(text, word)
            text = clip_words(text, 22)
            if len(text) > 8:
                return text
    hand = HAND_MEANINGS.get(word.lower())
    if hand:
        return hand
    if hint:
        hint_clean = re.sub(r"^(n|v|adj|adv|prep|pron)\.?\s*", "", hint.strip(), flags=re.IGNORECASE)
        hint_clean = strip_word(hint_clean, word)
        hint_clean = clip_words(hint_clean, 12)
        if hint_clean:
            return clip_words(f"{label}. used in the sense of {hint_clean}", 22)
    return f"{label}. a {theme_title.lower()} word for this idea"


THEME_PLACE = {
    "101": ["in the science notes", "during the lab", "beside the sample", "in the nature lesson"],
    "102": ["in the history lesson", "at the public meeting", "in the news report", "during the debate"],
    "103": ["in the old tale", "during the story", "in the myth", "beside the temple scene"],
    "104": ["in the writing lesson", "during class", "in the notebook", "before the quiz"],
    "105": ["in the office meeting", "before the deadline", "in the work report", "during the interview"],
    "106": ["on the holiday", "after the match", "during the meal", "at the concert"],
    "107": ["beside the station", "on the map", "before noon", "near the city centre"],
    "108": ["during the conversation", "among friends", "in the family story", "after the introduction"],
    "109": ["at home", "before treatment", "in the safety talk", "after cleaning"],
    "110": ["in the description", "beside the label", "in the drawing", "before the colour note"],
}

NOUN_FRAMES = [
    "The notes mention the ___ {place}.",
    "A student pointed to the ___ {place}.",
    "The group needed the ___ {place}.",
    "She wrote about the ___ {place}.",
    "The picture showed the ___ {place}.",
    "They discussed the ___ {place}.",
    "His answer named the ___ {place}.",
    "The teacher asked for the ___ {place}.",
]
VERB_FRAMES = [
    "The class learned how to ___ {place}.",
    "They tried to ___ {place}.",
    "A careful student can ___ {place}.",
    "The guide shows when to ___ {place}.",
    "People sometimes ___ {place}.",
    "It is useful to ___ {place}.",
]
ADJECTIVE_FRAMES = [
    "The result looked ___ {place}.",
    "It was a ___ choice {place}.",
    "Her work seemed ___ {place}.",
    "The room felt ___ {place}.",
    "That answer sounded ___ {place}.",
    "The change made the task ___ {place}.",
]
ADVERB_FRAMES = [
    "She answered the question ___ {place}.",
    "The team worked ___ {place}.",
    "He spoke ___ {place}.",
    "They finished the task ___ {place}.",
    "The group moved ___ {place}.",
]


def example_for(word: str, pos: str, theme_id: str, level: str) -> str:
    kind = pos if pos in {"noun", "verb", "adjective", "adverb"} else "noun"
    frames = {
        "noun": NOUN_FRAMES,
        "verb": VERB_FRAMES,
        "adjective": ADJECTIVE_FRAMES,
        "adverb": ADVERB_FRAMES,
    }[kind]
    digest = sum((index + 1) * ord(char) for index, char in enumerate(word.lower()))
    frame = frames[digest % len(frames)]
    places = THEME_PLACE[theme_id]
    place = places[digest % len(places)]
    sentence = frame.format(place=place)
    if "___" not in sentence:
        sentence = "The sentence needs ___ in this place."
    return sentence


PAIR_STOP = {
    "noun", "verb", "adjective", "adverb", "preposition", "with", "from", "that",
    "this", "than", "then", "when", "which", "their", "there", "about", "into",
    "also", "called", "used", "someone", "something", "person", "people",
}


def pair_for(word: str, pos: str, theme_id: str, entry: dict | None, related: list[str], meaning: str = "") -> str:
    if related:
        return clip_words(f"{word} / {related[0]}", 8)
    tokens = []
    for token in re.findall(r"[A-Za-z]+", meaning):
        low = token.lower()
        if low == word.lower() or low in PAIR_STOP or len(low) < 4:
            continue
        tokens.append(low)
    if tokens:
        return clip_words(f"{word} / {tokens[0]}", 8)
    if pos == "verb":
        return f"to {word}"
    if pos == "adjective":
        return f"a {word} thing"
    if pos == "adverb":
        return f"speak {word}"
    return f"{word} / meaning"


def level_for(ks: str, word: str, theme_id: str) -> str:
    if ks == "1":
        return "Lv 1"
    if ks == "2":
        return "Lv 2"
    if ks == "3":
        return "Lv 3"
    if ks == "4":
        academic = len(word) >= 10 or (
            theme_id in {"101", "102", "104", "105"}
            and len(word) >= 9
            and word.endswith(("tion", "sion", "ity", "ism", "ence", "ance", "ology"))
        )
        return "Lv 5" if academic else "Lv 4"
    return "Lv 3"


def keyword_theme(word: str) -> str | None:
    tokens = set(re.findall(r"[a-z]+", word.lower()))
    tokens.add(word.lower())
    best = None
    best_hits = 0
    for theme_id, words in KEYWORDS.items():
        hits = len(tokens & words)
        if hits > best_hits:
            best_hits = hits
            best = theme_id
    return best if best_hits else None


def choose_theme(categories: set[str], sizes: dict[str, int]) -> str | None:
    topics = [cid for cid in categories if cid in TOPIC]
    if topics:
        topics.sort(key=lambda cid: (sizes.get(cid, 0), int(cid)))
        return topics[0]
    if "110" in categories:
        return "110"
    if "112" in categories:
        return "112"
    return None


def family_extras(word: str, known: set[str], dictionary: set[str]) -> list[str]:
    stem = word.lower()
    candidates = []
    if " " in stem:
        return []
    endings = []
    if stem.endswith("e"):
        endings = [stem + "d", stem[:-1] + "ing", stem + "r", stem + "ly"]
    else:
        endings = [stem + "ed", stem + "ing", stem + "er", stem + "ly", stem + "ness", stem + "ment", stem + "tion"]
    for item in endings:
        if item != stem and (item in known or item in dictionary):
            candidates.append(item)
        if len(candidates) >= 2:
            break
    return candidates


def ts_string(value: str) -> str:
    return json.dumps(value, ensure_ascii=False)


def write_seed_file(slug: str, cards: list[dict[str, str]]) -> None:
    lines = [
        "// Generated by scripts/build-edb-seeds.py. Edit the generator, then rebuild.",
        "export const cards: Record<string, string>[] = [",
    ]
    for card in cards:
        lines.append("  {")
        for key in ("word", "pos", "meaning", "example", "related words", "pair", "level"):
            lines.append(f"    {ts_string(key)}: {ts_string(card[key])},")
        lines.append("  },")
    lines.append("];")
    lines.append("")
    (OUT_DIR / f"{slug}.ts").write_text("\n".join(lines), encoding="utf-8")


def load_tsv_rows() -> list[dict[str, str]]:
    if not GLOSS_PATH.exists():
        return []
    rows: list[dict[str, str]] = []
    index_of: dict[tuple[str, str], int] = {}
    with GLOSS_PATH.open(encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle, delimiter="\t")
        for raw in reader:
            word, pos, zh = repair_tsv_fields(raw.get("word") or "", raw.get("pos") or "", raw.get("zh") or "")
            if not word:
                continue
            row = {"word": word, "pos": pos, "zh": zh}
            key = gloss_key(word, pos)
            if key in index_of:
                rows[index_of[key]] = row
            else:
                index_of[key] = len(rows)
                rows.append(row)
    return rows


def save_tsv_rows(rows: list[dict[str, str]]) -> None:
    with GLOSS_PATH.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(GLOSS_FIELDS), delimiter="\t", lineterminator="\n")
        writer.writeheader()
        for row in rows:
            writer.writerow({field: row.get(field, "") for field in GLOSS_FIELDS})


def fill_empty_zh(rows: list[dict[str, str]]) -> None:
    cedict_index, cedict_freq = load_cedict()
    for row in rows:
        if row["zh"]:
            continue
        zh, _candidates = propose_cedict(row["word"], row["pos"], cedict_index, cedict_freq)
        hand = clean_zh(HAND_ZH.get(row["word"].lower().strip(), ""))
        row["zh"] = hand or clean_zh(zh)


def seed_theme_queues() -> dict[str, deque[str]]:
    queues: dict[str, deque[str]] = defaultdict(deque)
    for theme_id in THEME_ORDER:
        path = OUT_DIR / f"{THEMES[theme_id][0]}.ts"
        if not path.exists():
            continue
        for word in re.findall(r'"word": "([^"]+)"', path.read_text(encoding="utf-8")):
            queues[word.lower()].append(theme_id)
    return queues


def theme_for_row(
    word: str,
    queues: dict[str, deque[str]],
    last_theme: dict[str, str],
    cats_by_word: dict[str, set[str]],
    sizes: dict[str, int],
) -> str:
    lookup = WORD_ALIASES.get(word.lower(), word)
    key = lookup.lower()
    if key in FOOD_TO_CULTURE:
        queued = queues.get(key)
        if queued:
            queued.popleft()
        last_theme[key] = "108"
        return "108"
    queued = queues.get(key)
    if queued:
        theme = queued.popleft()
        last_theme[key] = theme
        return theme
    if key in last_theme:
        return last_theme[key]
    cats = cats_by_word.get(lookup) or cats_by_word.get(word) or cats_by_word.get(key) or set()
    theme = choose_theme(cats, sizes) if cats else None
    if theme not in THEMES:
        theme = keyword_theme(word)
    if theme not in THEMES:
        theme = "110"
    last_theme[key] = theme
    return theme


def publish_seeds(rows: list[dict[str, str]]) -> dict:
    book = load_workbook(SOURCE)
    pos_names = {row["posid"]: row["name"] for row in book["poslist"]}
    ks_by_word = {row["word"].strip(): row["ksid"].strip() for row in book["alpha"]}
    related_by_word: dict[str, list[str]] = defaultdict(list)
    for row in book["related"]:
        head = row["word"].strip()
        form = clean_related(row["wordrelated"])
        if form and form not in related_by_word[head]:
            related_by_word[head].append(form)
    cats_by_word: dict[str, set[str]] = defaultdict(set)
    for row in book["wordlistcat"]:
        cats_by_word[row["wordid"].strip()].add(row["catid"].strip())
    sizes: dict[str, int] = defaultdict(int)
    for cats in cats_by_word.values():
        for cid in cats:
            sizes[cid] += 1

    queues = seed_theme_queues()
    last_theme: dict[str, str] = {}
    by_theme: dict[str, list[dict[str, str]]] = {cid: [] for cid in THEME_ORDER}
    missing_zh: list[str] = []
    for row in rows:
        zh = format_meaning(row["zh"])
        if not zh:
            missing_zh.append(row["word"])
            continue
        theme_id = theme_for_row(row["word"], queues, last_theme, cats_by_word, sizes)
        related = list(related_by_word.get(row["word"], []))[:6]
        ks = ks_by_word.get(row["word"], "3")
        if ks not in {"1", "2", "3", "4"}:
            ks = "3"
        by_theme[theme_id].append(
            {
                "word": row["word"],
                "pos": row["pos"],
                "meaning": zh,
                "example": example_for(row["word"], row["pos"], theme_id, ks),
                "related words": ", ".join(related),
                "pair": pair_for(row["word"], row["pos"], theme_id, None, related, zh),
                "level": level_for(ks, row["word"], theme_id),
            }
        )

    summary: dict[str, int] = {}
    total = 0
    for theme_id in THEME_ORDER:
        cards = by_theme[theme_id]
        slug = THEMES[theme_id][0]
        write_seed_file(slug, cards)
        summary[slug] = len(cards)
        total += len(cards)
    write_index_module()
    write_public_catalog(summary)
    remove_stale_seed_files()
    return {"total": total, "decks": summary, "missing_zh": missing_zh, "missing_zh_count": len(missing_zh)}


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Build EDB theme seeds")
    parser.add_argument(
        "--glosses-only",
        action="store_true",
        help="Update data/edb/zh-glosses.tsv without writing seed modules",
    )
    parser.add_argument(
        "--refresh-proposed",
        action="store_true",
        help="Fill blank zh from CEDICT/HAND; never overwrites a gloss you already wrote",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> None:
    args = parse_args(argv)
    rows = load_tsv_rows()
    if args.refresh_proposed:
        fill_empty_zh(rows)
    save_tsv_rows(rows)
    if args.glosses_only:
        print(json.dumps({"rows": len(rows), "path": str(GLOSS_PATH.relative_to(ROOT)), "emitted": False}, indent=2))
        return
    result = publish_seeds(rows)
    result["path"] = str(GLOSS_PATH.relative_to(ROOT))
    result["emitted"] = True
    print(json.dumps(result, indent=2, ensure_ascii=False))


def write_index_module() -> None:
    lines = [
        "// Theme seeds built from the curriculum wordlist. The seeds screen imports this module.",
        "import type { SeedList } from '../types';",
    ]
    for theme_id in THEME_ORDER:
        slug = THEMES[theme_id][0]
        lines.append(f"import {{ cards as {slug}Cards }} from './{slug}';")
    lines += [
        "",
        "const FIELDS = ['word', 'pos', 'meaning', 'example', 'related words', 'pair', 'level'];",
        "const RECIPE = { promptField: 'meaning', answerField: 'word', mode: 'recall' as const };",
        "const DISCLAIMER =",
        "  'Original study cards based on the curriculum wordlist. Meanings are short traditional Chinese glosses. English examples and pairs are original. This is not an official or endorsed pack.';",
        "",
        "function pack(",
        "  id: string,",
        "  title: string,",
        "  summary: string,",
        "  cards: Record<string, string>[],",
        "): SeedList {",
        "  return {",
        "    id,",
        "    title,",
        "    summary,",
        "    disclaimer: DISCLAIMER,",
        "    fields: FIELDS,",
        "    recipe: RECIPE,",
        "    cards: cards.map((values) => ({ values })),",
        "  };",
        "}",
        "",
        "export const edbThemeSeeds: SeedList[] = [",
    ]
    for theme_id in THEME_ORDER:
        slug, title, summary = THEMES[theme_id]
        lines.append(
            f"  pack({ts_string('seed-edb-' + slug)}, {ts_string(title)}, {ts_string(summary)}, {slug}Cards),"
        )
    lines.append("];")
    lines.append("")
    (OUT_DIR / "index.ts").write_text("\n".join(lines), encoding="utf-8")


def write_public_catalog(summary: dict[str, int]) -> None:
    lines = [
        "// Public theme decks every install can open. Card text stays in the theme modules,",
        "// so Home can list these without loading the cards.",
        "",
        "export type PublicDeckSummary = {",
        "  id: string;",
        "  title: string;",
        "  summary: string;",
        "  cardCount: number;",
        "  visibility: 'public';",
        "};",
        "",
        "export const publicThemeDecks: PublicDeckSummary[] = [",
    ]
    for theme_id in THEME_ORDER:
        slug, title, blurb = THEMES[theme_id]
        lines.append("  {")
        lines.append(f"    id: {ts_string('seed-edb-' + slug)},")
        lines.append(f"    title: {ts_string(title)},")
        lines.append(f"    summary: {ts_string(blurb)},")
        lines.append(f"    cardCount: {summary.get(slug, 0)},")
        lines.append("    visibility: 'public',")
        lines.append("  },")
    lines.append("];")
    lines.append("")
    (ROOT / "src" / "seeds" / "public-catalog.ts").write_text("\n".join(lines), encoding="utf-8")


def remove_stale_seed_files() -> None:
    keep = {THEMES[cid][0] for cid in THEME_ORDER} | {"index"}
    for path in OUT_DIR.glob("*.ts"):
        if path.stem not in keep:
            path.unlink()


if __name__ == "__main__":
    main()

