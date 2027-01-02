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
import {
  faDemonSigil,
  faMinionSigil,
  faPoisonNodashii,
  faPoisonVigormortis,
  faPoisonPukka,
  faAxe,
  faHighHeel,
  faVortoxCyclone,
  faPipe,
} from "./icons/customIcons";

const faIcons = [
  "AddressCard",
  "BalanceScale",
  "Beer",
  "Bolt",
  "BookOpen",
  "BookDead",
  "Brain",
  "BroadcastTower",
  "Bullhorn",
  "Bullseye",
  "Chair",
  "Check",
  "CheckCircle",
  "CheckSquare",
  "Clone",
  "CloudMoon",
  "Cog",
  "Cogs",
  "Copy",
  "Clipboard",
  "Crosshairs",
  "Crown",
  "Dice",
  "Dizzy",
  "Dragon",
  "ExchangeAlt",
  "ExclamationTriangle",
  "Expand",
  "Eye",
  "EyeSlash",
  "FileCode",
  "FileUpload",
  "Flask",
  "Forward",
  "Gavel",
  "GlassCheers",
  "HandPaper",
  "HandPointRight",
  "Heart",
  "HeartBroken",
  "Heartbeat",
  "IdBadge",
  "Image",
  "InfoCircle",
  "Key",
  "Link",
  "ListOl",
  "Lock",
  "Magic",
  "Mask",
  "MinusCircle",
  "Moon",
  "Palette",
  "Pen",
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
  "SkullCrossbones",
  "Spider",
  "Square",
  "Star",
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
  "UserSecret",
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
  faDemonSigil,
  faMinionSigil,
  faPoisonNodashii,
  faPoisonVigormortis,
  faPoisonPukka,
  faAxe,
  faHighHeel,
  faVortoxCyclone,
  faPipe,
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
