import Vue from "vue";
import { library } from "@fortawesome/fontawesome-svg-core";
import { fas } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/vue-fontawesome";
import AssistantPreview from "./AssistantPreview";

const iconNames = [
  "Check",
  "CheckSquare",
  "Clipboard",
  "CloudMoon",
  "Cog",
  "ExchangeAlt",
  "ExclamationTriangle",
  "Forward",
  "HandPointRight",
  "MinusCircle",
  "Play",
  "RedoAlt",
  "Skull",
  "Sun",
  "Times",
  "Undo",
  "Users",
];

library.add(...iconNames.map((name) => fas["fa" + name]));
Vue.component("font-awesome-icon", FontAwesomeIcon);
Vue.config.productionTip = false;

new Vue({
  render: (createElement) => createElement(AssistantPreview),
}).$mount("#assistant-preview");
