// Playwright Test config — run in the Playwright Docker image (tools/test.ps1 locally, GitHub Actions in CI)
const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: 'tests',
  timeout: 5 * 60 * 1000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  workers: process.env.CI ? 2 : 6, // ten SwiftShader browsers at once ran out of the container's memory ("Target crashed")
  reporter: process.env.CI
    ? [['list'], ['github'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]], // in CI a failure is an annotation too: readable without the repository's rights (its log is not)
  use: {
    baseURL: 'http://127.0.0.1:8770',
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
    timezoneId: 'UTC',
    locale: 'en-GB',
    trace: 'retain-on-failure',
    browserName: 'chromium',
    // WebGL and WebGPU without a GPU: SwiftShader (the suite runs on the WebGL 2 fallback; tests/webgpu.spec.js on WebGPU)
    launchOptions: {
      args: [
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist',
        '--enable-unsafe-webgpu',
        '--use-webgpu-adapter=swiftshader',
      ],
    },
  },
  webServer: {
    command: 'node tests/support/serve.js 8770',
    url: 'http://127.0.0.1:8770/index.html',
    reuseExistingServer: !process.env.CI,
  },
});
