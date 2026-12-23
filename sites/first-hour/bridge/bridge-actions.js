// What other agent sites may use: only the public first steps. A person's case is never shared.
import { firstStepsAction } from "../js/shared-actions.js";

export function registerActions(actions) {
  actions.register({ ...firstStepsAction, availability: "bridge", callerOrigins: ["*"] });
}
