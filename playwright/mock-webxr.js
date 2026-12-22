(function () {
  // WebXR harness for the webxr-entry specs: a fake `navigator.xr` whose
  // `requestSession` records its arguments on `window.__fakeXr
  // .requestSessionCalls`, and a fake `window.XRGPUBinding` whose layer
  // textures come from the page's real `GPUDevice.createTexture`, so the
  // engine's real WebGPU commands (clear, copy, frame graph) run against
  // real textures while the session itself stays fake.
  try {
    window.__PLAYWRIGHT_TESTING = true;
  } catch (e) {
    /* ignore */
  }

  const requestSessionCalls = [];
  window.__fakeXr = { requestSessionCalls };

  let nextHandle = 1;
  const frameCallbacks = new Map();

  function makeFakeSession() {
    const listeners = new Map();
    const session = {
      ended: false,
      enabledFeatures: ['webgpu', 'layers'],
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type).add(fn);
      },
      removeEventListener(type, fn) {
        listeners.get(type)?.delete(fn);
      },
      dispatchEvent(event) {
        listeners.get(event.type)?.forEach((fn) => fn(event));
        return true;
      },
      requestAnimationFrame(cb) {
        const handle = nextHandle++;
        frameCallbacks.set(handle, cb);
        return handle;
      },
      cancelAnimationFrame(handle) {
        frameCallbacks.delete(handle);
      },
      requestReferenceSpace() {
        return Promise.resolve({ type: 'local-floor' });
      },
      updateRenderState() {
        return Promise.resolve();
      },
      end() {
        session.ended = true;
        session.dispatchEvent({ type: 'end' });
        return Promise.resolve();
      },
    };
    return session;
  }

  const session = makeFakeSession();

  // The engine creates the panel's own textures with RENDER_ATTACHMENT |
  // COPY_SRC | COPY_DST; the fake's layer textures must accept the copies
  // into them (COPY_DST + RENDER_ATTACHMENT for the canvas upload, COPY_DST
  // as the target of the texture-to-texture copy).
  const SUB_IMAGE_USAGE = 0x10 | 0x02 | 0x04; // RENDER_ATTACHMENT | COPY_DST | COPY_SRC

  class FakeXRGPUBinding {
    constructor(_session, device) {
      this.device = device;
    }
    get usesDepthValues() {
      return false;
    }
    get nativeProjectionScaleFactor() {
      return 1;
    }
    createProjectionLayer() {
      return { textureWidth: 640, textureHeight: 640, destroy() {} };
    }
    createQuadLayer(init) {
      return Object.assign({}, init, { textureWidth: 1024, textureHeight: 512, destroy() {} });
    }
    subImage(width, height) {
      const colorTexture = this.device.createTexture({
        size: { width, height },
        format: 'rgba8unorm',
        usage: SUB_IMAGE_USAGE,
      });
      return {
        colorTexture,
        depthStencilTexture: null,
        viewport: { x: 0, y: 0, width, height },
        getViewDescriptor: () => ({
          dimension: '2d',
          baseMipLevel: 0,
          mipLevelCount: 1,
          baseArrayLayer: 0,
          arrayLayerCount: 1,
        }),
      };
    }
    getViewSubImage() {
      return this.subImage(640, 640);
    }
    getSubImage() {
      return this.subImage(1024, 512);
    }
    getPreferredColorFormat() {
      return 'bgra8unorm';
    }
  }

  window.XRGPUBinding = FakeXRGPUBinding;

  Object.defineProperty(navigator, 'xr', {
    configurable: true,
    value: {
      // `isSessionSupported` never prompts on a real runtime either.
      isSessionSupported: () => Promise.resolve(true),
      requestSession(mode, options) {
        requestSessionCalls.push([mode, options]);
        return Promise.resolve(session);
      },
    },
  });
})();
