/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-f0c192c2'], (function (workbox) { 'use strict';

  self.addEventListener('message', event => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
      self.skipWaiting();
    }
  });

  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "index.html",
    "revision": "6c597b56f9674d8653479efeb470571f"
  }, {
    "url": "favicon.png",
    "revision": "2e37ad93212eade1f8035af629863e36"
  }, {
    "url": "icons/icon-512.png",
    "revision": "0963e784aa1ba4c170c93db913edc90c"
  }, {
    "url": "icons/icon-192.png",
    "revision": "fb1af89ed4e2ef4a8e7a37ac29655e27"
  }, {
    "url": "assets/workbox-window.prod.es5-XocebZZQ.js",
    "revision": null
  }, {
    "url": "assets/web-ux0eRrmQ.js",
    "revision": null
  }, {
    "url": "assets/web-MMqxQws-.js",
    "revision": null
  }, {
    "url": "assets/purify.es-DHRlWJ84.js",
    "revision": null
  }, {
    "url": "assets/index.es-CtwJj6bQ.js",
    "revision": null
  }, {
    "url": "assets/index-CkOrl_PA.js",
    "revision": null
  }, {
    "url": "assets/index-CFMOPjxT.css",
    "revision": null
  }, {
    "url": "assets/html2canvas-CVa3FErA.js",
    "revision": null
  }, {
    "url": "assets/enertech-logo-full-DoaPQesn.jpg",
    "revision": null
  }, {
    "url": "assets/enertech-emblem-B724_Uu4.jpg",
    "revision": null
  }, {
    "url": "assets/aistudio/image_ba541d2b.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_8f68a66c.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_4281d030.png",
    "revision": null
  }, {
    "url": "favicon.png",
    "revision": "2e37ad93212eade1f8035af629863e36"
  }, {
    "url": "icons/icon-192.png",
    "revision": "fb1af89ed4e2ef4a8e7a37ac29655e27"
  }, {
    "url": "icons/icon-512.png",
    "revision": "0963e784aa1ba4c170c93db913edc90c"
  }, {
    "url": "manifest.webmanifest",
    "revision": "7215962b003cb0dedcb3365976fe5459"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("/index.html"), {
    denylist: [/^\/api/]
  }));

}));
