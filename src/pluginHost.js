const createPluginHost = () => {
  const plugins = [];
  let storeInstalled = false;

  const getHook = (plugin, name) =>
    plugin && plugin.hooks && typeof plugin.hooks[name] === "function"
      ? plugin.hooks[name]
      : null;

  const host = {
    plugins,

    register(plugin) {
      if (!plugin || !plugin.id) return host;
      if (plugins.some((existing) => existing.id === plugin.id)) return host;
      plugins.push(plugin);
      return host;
    },

    registerAll(list = []) {
      list.forEach((plugin) => host.register(plugin));
      return host;
    },

    installStore(store) {
      if (storeInstalled) return;
      storeInstalled = true;
      plugins.forEach((plugin) => {
        if (
          plugin.storeNamespace &&
          plugin.storeModule &&
          !store.hasModule?.(plugin.storeNamespace) &&
          !store.state[plugin.storeNamespace]
        ) {
          store.registerModule(plugin.storeNamespace, plugin.storeModule);
        }
        if (typeof plugin.installStore === "function") {
          plugin.installStore(store, host);
        }
      });
    },

    installVue(Vue) {
      Vue.prototype.$plugins = host;
    },

    getOverlayComponents() {
      return plugins
        .filter((plugin) => plugin.overlayComponent)
        .map((plugin) => ({
          id: plugin.id,
          component: plugin.overlayComponent,
        }));
    },

    getMenuItems(tab, store) {
      return plugins.flatMap((plugin) =>
        (plugin.menuItems || [])
          .filter(
            (item) =>
              item.tab === tab &&
              (typeof item.visible !== "function" || item.visible(store)),
          )
          .map((item) => ({
            ...item,
            id: `${plugin.id}:${item.id}`,
          })),
      );
    },

    getPlayerClasses(store, player, index) {
      return plugins.reduce((classes, plugin) => {
        const hook = getHook(plugin, "getPlayerClasses");
        if (!hook) return classes;
        return Object.assign(classes, hook({ store, player, index }) || {});
      }, {});
    },

    getPlayerStyles(store, player, index) {
      return plugins.reduce((styles, plugin) => {
        const hook = getHook(plugin, "getPlayerStyles");
        if (!hook) return styles;
        return Object.assign(styles, hook({ store, player, index }) || {});
      }, {});
    },

    getPlayerStatusEffect(store, player, index) {
      for (const plugin of plugins) {
        const hook = getHook(plugin, "getPlayerStatusEffect");
        if (!hook) continue;
        const result = hook({ store, player, index });
        if (result) return result;
      }
      return null;
    },

    getPlayerVoteOrder(store, player, index) {
      for (const plugin of plugins) {
        const hook = getHook(plugin, "getPlayerVoteOrder");
        if (!hook) continue;
        const result = hook({ store, player, index });
        if (result) return result;
      }
      return null;
    },

    getPlayerKillEffect(store, player, index) {
      for (const plugin of plugins) {
        const hook = getHook(plugin, "getPlayerKillEffect");
        if (!hook) continue;
        const result = hook({ store, player, index });
        if (result) return result;
      }
      return null;
    },

    getPlayerFakeDeathEffect(store, player, index) {
      for (const plugin of plugins) {
        const hook = getHook(plugin, "getPlayerFakeDeathEffect");
        if (!hook) continue;
        const result = hook({ store, player, index });
        if (result) return result;
      }
      return null;
    },

    getPlayerRevivalEffect(store, player, index) {
      for (const plugin of plugins) {
        const hook = getHook(plugin, "getPlayerRevivalEffect");
        if (!hook) continue;
        const result = hook({ store, player, index });
        if (result) return result;
      }
      return null;
    },

    getPlayerTokenEffect(store, player, index) {
      for (const plugin of plugins) {
        const hook = getHook(plugin, "getPlayerTokenEffect");
        if (!hook) continue;
        const result = hook({ store, player, index });
        if (result) return result;
      }
      return null;
    },

    shouldAnimateRoleChange(store, player, index) {
      return plugins.some((plugin) => {
        const hook = getHook(plugin, "shouldAnimateRoleChange");
        return Boolean(hook && hook({ store, player, index }));
      });
    },

    handlePlayerTokenClick(store, player, index) {
      return plugins.some((plugin) => {
        const hook = getHook(plugin, "onPlayerTokenClick");
        return Boolean(hook && hook({ store, player, index }));
      });
    },

    handleShowBluffsFullscreen(store, bluffs) {
      return plugins.some((plugin) => {
        const hook = getHook(plugin, "onShowBluffsFullscreen");
        return Boolean(hook && hook({ store, bluffs }));
      });
    },

    isGameInProgress(state) {
      return plugins.some((plugin) => {
        const hook = getHook(plugin, "isGameInProgress");
        return Boolean(hook && hook({ state }));
      });
    },

    isCenterOccupied(store) {
      return plugins.some((plugin) => {
        const hook = getHook(plugin, "isCenterOccupied");
        return Boolean(hook && hook({ store }));
      });
    },

    canActivateCenter(store) {
      return plugins.some((plugin) => {
        const hook = getHook(plugin, "canActivateCenter");
        return Boolean(hook && hook({ store }));
      });
    },

    handleCenterClick(store) {
      return plugins.some((plugin) => {
        const hook = getHook(plugin, "onCenterClick");
        return Boolean(hook && hook({ store }));
      });
    },

    resolvePlayerSourceRoleId(player, roles) {
      for (const plugin of plugins) {
        const hook = getHook(plugin, "resolvePlayerSourceRoleId");
        if (!hook) continue;
        const resolved = hook({ player, roles });
        if (resolved) return resolved;
      }
      return player?.role?.id || "";
    },

    shouldKeepReminderOnRoleChange(reminder, roles) {
      return plugins.some((plugin) => {
        const hook = getHook(plugin, "shouldKeepReminderOnRoleChange");
        return Boolean(hook && hook({ reminder, roles }));
      });
    },

    notify(hookName, context) {
      plugins.forEach((plugin) => {
        const hook = getHook(plugin, hookName);
        if (hook) hook(context);
      });
    },

    async notifyAsync(hookName, context) {
      for (const plugin of plugins) {
        const hook = getHook(plugin, hookName);
        if (hook) {
          await hook(context);
        }
      }
    },
  };

  return host;
};

const pluginHost = createPluginHost();

export { createPluginHost };
export default pluginHost;
