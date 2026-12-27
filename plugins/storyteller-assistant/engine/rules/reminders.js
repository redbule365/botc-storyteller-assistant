import { getRoleBehavior } from "../roles";

export const REMINDER_LIFECYCLE = Object.freeze({
  CONTINUOUS: "continuous",
  DURATION: "duration",
  USAGE: "usage",
  IDENTITY: "identity",
  EVENT: "event",
});

const getRole = (roles, roleId) =>
  roles && typeof roles.get === "function" ? roles.get(roleId) : null;

export const getReminderDefinition = (reminder, roles) => {
  if (!reminder) return {};
  if (reminder.lifecycle || reminder.effect) {
    return {
      lifecycle: reminder.lifecycle || REMINDER_LIFECYCLE.EVENT,
      effect: reminder.effect || "",
      sourceBound:
        reminder.effect === "grandchild"
          ? false
          : Boolean(reminder.sourceBound),
      expires: reminder.expires || "",
    };
  }

  const role = getRole(roles, reminder.role);
  const behavior = getRoleBehavior(reminder.role);
  const reminderIndex =
    role && Array.isArray(role.reminders)
      ? role.reminders.indexOf(reminder.name)
      : -1;
  if (reminderIndex >= 0) {
    return behavior.reminders?.[reminderIndex] || {};
  }
  const globalIndex =
    role && Array.isArray(role.remindersGlobal)
      ? role.remindersGlobal.indexOf(reminder.name)
      : -1;
  if (globalIndex >= 0) {
    return behavior.remindersGlobal?.[globalIndex] || {};
  }
  if (
    reminder.role === "marionette" &&
    ["是提线木偶", "Is the Marionette"].includes(reminder.name)
  ) {
    return behavior.remindersGlobal[0];
  }
  if (
    reminder.role === "drunk" &&
    (reminder.name === "是酒鬼" || reminder.name === "Drunk")
  ) {
    return (
      behavior.remindersGlobal?.[0] || {
        lifecycle: REMINDER_LIFECYCLE.IDENTITY,
        effect: "drunk",
      }
    );
  }
  if (
    reminder.role === "lunatic" &&
    ["是疯子", "Is the Lunatic"].includes(reminder.name)
  ) {
    return (
      behavior.remindersGlobal?.[0] || {
        lifecycle: REMINDER_LIFECYCLE.IDENTITY,
        effect: "isLunatic",
      }
    );
  }
  return {};
};

export const decorateReminder = (reminder, roles) => ({
  ...reminder,
  ...getReminderDefinition(reminder, roles),
});

export const reminderHasEffect = (reminder, effect, roles) =>
  getReminderDefinition(reminder, roles).effect === effect;

export const playerHasEffect = (player, effect, roles) =>
  (player?.reminders || []).some((reminder) =>
    reminderHasEffect(reminder, effect, roles),
  );

export const countPlayerEffect = (player, effect, roles) =>
  (player?.reminders || []).filter((reminder) =>
    reminderHasEffect(reminder, effect, roles),
  ).length;

export const isContinuousReminder = (reminder, roles) => {
  const definition = getReminderDefinition(reminder, roles);
  return (
    definition.lifecycle === REMINDER_LIFECYCLE.CONTINUOUS ||
    definition.lifecycle === REMINDER_LIFECYCLE.DURATION
  );
};

export const isSourceBoundReminder = (reminder, roles) => {
  const definition = getReminderDefinition(reminder, roles);
  return isContinuousReminder(reminder, roles) && definition.sourceBound;
};
