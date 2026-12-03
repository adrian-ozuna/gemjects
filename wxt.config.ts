import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifestVersion: 3,
  manifest: {
    name: 'Gemjects',
    description:
      'Introduces projects to Gemini so you can organize your chats instead of them being scattered all over the place.',
    permissions: ['storage'],
    // Toolbar icon (the manifest `icons` are picked up from public/icon/<size>.png).
    action: {
      default_icon: {
        16: 'icon/16.png',
        32: 'icon/32.png',
        48: 'icon/48.png',
      },
    },
    browser_specific_settings: {
      gecko: {
        id: 'gemjects@gemjects.dev',
        // data_collection_permissions is only supported from Firefox 140.
        strict_min_version: '140.0',
        data_collection_permissions: { required: ['none'] },
      },
      gecko_android: {
        strict_min_version: '142.0',
      },
    },
  },
  // Keep the AMO source upload to what's needed to rebuild the extension.
  zip: {
    excludeSources: ['video/**', 'agents/**', 'docs/**'],
  },
});
