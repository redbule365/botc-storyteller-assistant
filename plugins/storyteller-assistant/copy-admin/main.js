import Vue from "vue";
import { library } from "@fortawesome/fontawesome-svg-core";
import { fas } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/vue-fontawesome";
import CopyAdminApp from "./CopyAdminApp";
import { faVortoxCyclone } from "../../../src/icons/customIcons";

const iconNames = [
  "AddressCard",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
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
  "EyeSlash",
  "FileCode",
  "FileImport",
  "Filter",
  "GripVertical",
  "HandPointRight",
  "Image",
  "Landmark",
  "LayerGroup",
  "Plus",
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
];

library.add(...iconNames.map((name) => fas["fa" + name]), faVortoxCyclone);
Vue.component("font-awesome-icon", FontAwesomeIcon);
Vue.config.productionTip = false;

new Vue({
  render: (createElement) => createElement(CopyAdminApp),
}).$mount("#assistant-copy-admin");
