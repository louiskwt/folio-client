const http = require('http');
const { getDefaultConfig } = require('expo/metro-config');

// wa-sqlite needs SharedArrayBuffer. The browser only enables it when the
// document response is cross-origin isolated. Expo serves the SPA HTML before
// Metro middleware, so these headers have to be set on every dev response.
const writeHead = http.ServerResponse.prototype.writeHead;
http.ServerResponse.prototype.writeHead = function writeHeadWithIsolation(...args) {
  if (!this.headersSent) {
    if (!this.getHeader('Cross-Origin-Embedder-Policy')) {
      this.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    }
    if (!this.getHeader('Cross-Origin-Opener-Policy')) {
      this.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    }
  }
  return writeHead.apply(this, args);
};

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

if (!config.resolver.assetExts.includes('wasm')) {
  config.resolver.assetExts.push('wasm');
}

const enhanceMiddleware = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, metroServer) => {
  const enhancedMiddleware = enhanceMiddleware ? enhanceMiddleware(middleware, metroServer) : middleware;
  return (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    return enhancedMiddleware(req, res, next);
  };
};

module.exports = config;
