import setupActions from "./setupActions";
import nightActions from "./nightActions";
import dayActions from "./dayActions";
import instantEventActions from "./instantEventActions";

export default {
  ...setupActions,
  ...nightActions,
  ...dayActions,
  ...instantEventActions,
};
