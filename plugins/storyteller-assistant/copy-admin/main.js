import Vue from "vue";
import { library } from "@fortawesome/fontawesome-svg-core";
import { fas } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/vue-fontawesome";
import CopyAdminApp from "./CopyAdminApp";

const iconNames = [
  "AddressCard",
  "ArrowLeft",
  "BookOpen",
  "Check",
  "CheckCircle",
  "Clipboard",
  "CloudMoon",
  "Cog",
  "Copy",
  "Download",
  "Edit",
  "ExclamationTriangle",
  "Eye",
  "FileCode",
  "FileImport",
  "Filter",
  "HandPointRight",
  "RedoAlt",
  "Save",
  "Search",
  "Skull",
  "SlidersH",
  "Sun",
  "TheaterMasks",
  "Times",
  "Undo",
  "Upload",
  "UserFriends",
];

library.add(...iconNames.map((name) => fas["fa" + name]));
Vue.component("font-awesome-icon", FontAwesomeIcon);
Vue.config.productionTip = false;

new Vue({
  render: (createElement) => createElement(CopyAdminApp),
}).$mount("#assistant-copy-admin");
