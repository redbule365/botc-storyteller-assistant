import Vue from "vue";
import App from "./App";
import store from "./store";
import pluginHost from "./pluginHost";
import { registerPwa } from "./pwa";
import { initWakeLock } from "./wakeLock";
import { library } from "@fortawesome/fontawesome-svg-core";
import { fas } from "@fortawesome/free-solid-svg-icons";
import { fab } from "@fortawesome/free-brands-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/vue-fontawesome";

const faIcons = [
  "AddressCard",
  "Beer",
  "BookOpen",
  "BookDead",
  "BroadcastTower",
  "Chair",
  "Check",
  "CheckSquare",
  "Clone",
  "CloudMoon",
  "Cog",
  "Copy",
  "Clipboard",
  "Crosshairs",
  "Dice",
  "Dragon",
  "ExchangeAlt",
  "ExclamationTriangle",
  "Expand",
  "EyeSlash",
  "FileCode",
  "FileUpload",
  "Flask",
  "Forward",
  "HandPaper",
  "HandPointRight",
  "Heartbeat",
  "Image",
  "Link",
  "ListOl",
  "Lock",
  "Mask",
  "MinusCircle",
  "PeopleArrows",
  "Play",
  "PlusCircle",
  "Question",
  "Random",
  "RedoAlt",
  "SearchMinus",
  "SearchPlus",
  "ShieldAlt",
  "Skull",
  "Square",
  "Sun",
  "Tags",
  "TheaterMasks",
  "Times",
  "TimesCircle",
  "TrashAlt",
  "Undo",
  "User",
  "UserEdit",
  "UserFriends",
  "Users",
  "VenusMars",
  "VolumeUp",
  "VolumeMute",
  "VoteYea",
  "WindowMaximize",
  "WindowMinimize",
  "Wrench",
];
const fabIcons = ["Github", "Discord"];
library.add(
  ...faIcons.map((i) => fas["fa" + i]),
  ...fabIcons.map((i) => fab["fa" + i]),
);
Vue.component("font-awesome-icon", FontAwesomeIcon);
pluginHost.installVue(Vue);
Vue.config.productionTip = false;

registerPwa();
initWakeLock();

new Vue({
  render: (h) => h(App),
  store,
}).$mount("#app");
