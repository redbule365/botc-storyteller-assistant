import Vue from "vue";
import { library } from "@fortawesome/fontawesome-svg-core";
import { fas } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/vue-fontawesome";
import CopyAdminApp from "./CopyAdminApp";
import {
  faAxe,
  faHighHeel,
  faVortoxCyclone,
  faPipe,
} from "../../../src/icons/customIcons";

const iconNames = [
  "AddressCard",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "Bolt",
  "BookOpen",
  "Brain",
  "Bullhorn",
  "Bullseye",
  "Check",
  "CheckCircle",
  "Clipboard",
  "CloudMoon",
  "Cog",
  "Copy",
  "Crosshairs",
  "Dizzy",
  "Download",
  "Edit",
  "ExchangeAlt",
  "ExclamationTriangle",
  "Eye",
  "EyeSlash",
  "FileCode",
  "FileImport",
  "Filter",
  "GripVertical",
  "HandPointRight",
  "HeartBroken",
  "Image",
  "Key",
  "Landmark",
  "LayerGroup",
  "Mask",
  "Moon",
  "Palette",
  "Plus",
  "Question",
  "RedoAlt",
  "Save",
  "Scroll",
  "Search",
  "Skull",
  "SlidersH",
  "Sort",
  "Sun",
  "Tags",
  "TheaterMasks",
  "Times",
  "TrashAlt",
  "Undo",
  "Upload",
  "UserFriends",
  "Wrench",
];

library.add(
  ...iconNames.map((name) => fas["fa" + name]),
  faAxe,
  faHighHeel,
  faVortoxCyclone,
  faPipe,
);
Vue.component("font-awesome-icon", FontAwesomeIcon);
Vue.config.productionTip = false;

new Vue({
  render: (createElement) => createElement(CopyAdminApp),
}).$mount("#assistant-copy-admin");
