// Mounts the chat in the page. Based on the official template (Apache 2.0) in
// official/skills/agentify-website/templates/site.js.
import { page } from "./js/app.js";
import { money } from "./js/case.js";
import { leave } from "./js/motion.js";

/**
 * Boots the browser runtime in the page's assistant section.
 *
 * It points the runtime at this folder, so the manifest, network and actions load from
 * the same place as the page. Before each irreversible action, it shows its own
 * confirmation dialog, written for the visitor.
 */
export class AssistantMount {
  /**
   * The first chat message once the visitor has a key: what the assistant can do here.
   */
  static GREETING = "I'm sorry this happened. Tell me how you paid and when, and I'll show you who to contact first.";

  /**
   * The same, when a case is already on the page.
   */
  static HAS_CASE = "I can see the case on this page. Ask me about any step, or press a question below.";

  /**
   * The first chat message while there is no key. The settings above it already say how to add one.
   */
  static NEEDS_KEY = "Add a key in the settings above, and I can answer here. The steps on this page work without one.";

  /**
   * The confirmation dialog's words for each irreversible action. Name each button after
   * what it does, so that "Cancel" never has two meanings. With no irreversible action,
   * leave this empty.
   */
  static DIALOGS = {
    clear_case: {
      title: "Clear everything?",
      sentence: "This deletes the facts, pasted text and reference numbers in this case. It can't be undone.",
      confirm: "Clear everything",
      decline: "Keep my case",
    },
  };

  /**
   * Boot the runtime and report the result in the status line.
   *
   * :return: The runtime engine, or null when boot failed.
   */
  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      // Load the runtime here, so a missing or broken runtime is reported too.
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      AssistantMount.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = AssistantMount.review;
      AssistantMount.defaultConsent = booted.engine.onConsent;
      booted.engine.onConsent = AssistantMount.consent;
      AssistantMount.guardPaste();
      const needsKey = AssistantMount.needsKey(booted.engine);
      // Not the runtime's error badge: that one also shows when the provider is busy.
      document.querySelector("#agent-app").toggleAttribute("data-needs-key", needsKey);
      AssistantMount.bringKeyUp(needsKey);
      status.textContent = needsKey
        ? "To chat, add a key in the settings below. The steps above work without it."
        : "The guide is ready.";
      AssistantMount.greet(needsKey ? AssistantMount.NEEDS_KEY : AssistantMount.GREETING);
      if (!needsKey) {
        AssistantMount.offerQuestions();
      }
      return booted.engine;
    } catch (error) {
      // The page must keep working without the assistant.
      status.textContent = "The guide could not load. The steps above still work.";
      document.querySelector(".skeleton")?.remove();
      console.error("Assistant startup failed", error);
      return null;
    }
  }

  /**
   * Put the key field, its buttons and their messages first in the settings. The runtime puts
   * them under the help, where a short panel hides them.
   *
   * :param needsKey: Whether to say where the key goes, in place of the runtime's long version.
   */
  static bringKeyUp(needsKey) {
    const settings = document.querySelector("#agent-app .ns-settings-body");
    const find = settings.querySelector.bind(settings);
    const message = find("#ns-profile-hint");
    find("#ns-in-use").after(find("#ns-key").closest("label"), find(".ns-start-actions"), message, find(".ns-openrouter-key"), find(".ns-otari-key"));
    message.setAttribute("role", "status");
    if (needsKey) {
      message.className = "ns-hint";
      message.textContent = "Your key is saved in this browser and goes only to your AI provider.";
    }
  }

  /**
   * List what is worth asking about the case on the page, most useful first.
   *
   * :return: [button label, message to send] pairs.
   */
  static questions() {
    const { method, facts, evidence } = page.case;
    const steps = page.case.steps();
    const open = (id) => steps.some((step) => step.id === id && !step.done);
    const payment = facts.amount && facts.reference && `the ${money(facts.amount)} payment, reference ${facts.reference}`;
    return [
      payment && open("receiver") && /pennyreed/i.test(facts.recipient) && ["Ask Pennyreed to hold the money", `Ask Pennyreed to hold ${payment}.`],
      evidence && ["Read what I pasted", "Read what I pasted and fill in the details."],
      method ? ["What do I do next?", "What should I do next, and what do I say?"] : ["What do I do first?", "I just sent money to a scammer. What do I do first?"],
      payment && open("first") && /fernhollow/i.test(evidence) && ["Report it to Fernhollow Bank", `Ask Fernhollow Bank to report ${payment}.`],
      ["Is a recovery offer real?", "Someone says they can get my money back for a $200 fee. Is that real?"],
      ["Can you call for me?", "Can you call my bank for me?"],
    ].filter(Boolean);
  }

  /**
   * Show up to three questions to press above the chat box. They follow the case, and a
   * pressed one makes room for the next until "New chat".
   */
  static offerQuestions() {
    const messages = document.querySelector("#ns-msgs");
    const input = document.querySelector("#ns-input");
    const row = document.createElement("div");
    row.className = "asks";
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", "Questions you can ask");
    messages.after(row);
    messages.tabIndex = -1;
    const asked = new Set();
    const draw = () => {
      if (messages.children.length === 1) {
        AssistantMount.greet(page.case.method ? AssistantMount.HAS_CASE : AssistantMount.GREETING);
      }
      const left = AssistantMount.questions().filter(([label]) => !asked.has(label)).slice(0, 3);
      row.replaceChildren(...left.map(([label, message]) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "button button-sm quiet";
        button.textContent = label;
        button.addEventListener("click", () => {
          asked.add(label);
          input.value = message;
          document.querySelector("#ns-send").click();
          draw();
          // The pressed button is gone. Focusing the chat box would open a phone's keyboard.
          messages.focus({ preventScroll: true });
        });
        return button;
      }));
    };
    document.addEventListener("casechange", draw);
    document.querySelector("#ns-newchat").addEventListener("click", () => {
      asked.clear();
      draw();
    });
    draw();
  }

  /**
   * Send a long paste to the evidence box. The guide can contact companies, so it must not
   * read text a scammer may have written.
   */
  static guardPaste() {
    document.querySelector("#ns-input")?.addEventListener("paste", (event) => {
      const text = event.clipboardData?.getData("text") ?? "";
      if (text.length < 200) {
        return;
      }
      event.preventDefault();
      page.addEvidence(text);
      document.querySelector("#assistant-status").textContent = "We moved your paste to the box under What happened. Ask the guide to read it there.";
    });
  }

  /**
   * Tell whether the chat needs the visitor's key before it can answer. This is the same
   * test as the runtime's "API key required" badge in runtime/ui.js.
   *
   * :param engine: The runtime's engine.
   * :return: True when the site uses a real model, does not pay for it, and has no key.
   */
  static needsKey(engine) {
    return !engine.mockLLM
      && !engine.publisherFundedLLM
      && (!engine.byokKey || engine.byokKey === "demo");
  }

  /**
   * Replace the runtime's general first chat message. "New chat" keeps the first message, so
   * it stays for the whole visit. Saving a key reloads the page, which brings the other one.
   *
   * :param words: GREETING or NEEDS_KEY.
   */
  static greet(words) {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) {
      first.textContent = words;
    }
  }

  /**
   * Ask the visitor to confirm actions before they run. One of this page's actions listed
   * in DIALOGS gets this page's dialog. Anything else, such as a partner site's action,
   * gets the runtime's own dialog.
   *
   * :param items: The actions waiting for confirmation, each with action, origin, effect
   *   and arguments.
   * :return: True when the visitor confirms.
   * :raises Error: The site's reason, when its own check refuses the action, or when a
   *   chat form bundles one of this page's DIALOGS actions with other actions.
   */
  static async review(items) {
    let confirmed = false;
    const pageOrigin = new URL(document.URL).origin;
    // This page's dialog shows one action with its details and runs the site's own check.
    // A chat form that bundles such an action with others would skip both, so nothing
    // runs.
    if (items.length > 1) {
      for (const item of items) {
        if (item.origin === pageOrigin && Object.hasOwn(AssistantMount.DIALOGS, item.action)) {
          throw new Error(`Nothing ran. "${AssistantMount.DIALOGS[item.action].confirm}" needs its own confirmation, so ask the assistant to do that on its own.`);
        }
      }
    }
    // A partner's action can have the same name as one of this page's. It gets the
    // runtime's dialog, which names the partner's origin, and this page's check never runs.
    const own = items.length === 1 && items[0].origin === pageOrigin;
    if (own && Object.hasOwn(AssistantMount.DIALOGS, items[0].action)) {
      const content = AssistantMount.dialogContent(items[0]);
      if (content.refusal) {
        // A dialog would offer a button that cannot work. The runtime runs nothing
        // and gives the agent this reason as an "Error from tool" message.
        throw new Error(content.refusal);
      }
      confirmed = await new Promise(AssistantMount.openDialog.bind(null, content));
    } else {
      confirmed = await AssistantMount.defaultReview(items);
    }
    AssistantMount.keepFocusInChat();
    return confirmed;
  }

  /**
   * Ask the visitor, with the runtime's consent card, whether to contact a partner site.
   * Focus the card while it waits, then put focus back in the chat.
   *
   * :param info: What the card shows, such as the partner's label and host and the request.
   * :return: The card's answer, unchanged: "allow", "always" or "decline". The runtime
   *   declines the call when this returns anything else.
   */
  static async consent(info) {
    // defaultConsent() adds the card at once. The card has no role, and the stylesheet
    // hides the status line while it waits, so name the card and focus its title.
    const answer = AssistantMount.defaultConsent(info);
    AssistantMount.focusConsentCard();
    const decision = await answer;
    // Answering the card removes its buttons, so focus may fall to the page body.
    AssistantMount.keepFocusInChat();
    return decision;
  }

  /**
   * Name the newest consent card after its title, for screen readers. Move focus to that
   * title when focus is in the chat or on the page body, not from the page's own form.
   */
  static focusConsentCard() {
    const cards = document.querySelectorAll("#ns-msgs .ns-consent");
    const card = cards[cards.length - 1];
    const title = card ? card.querySelector(".ns-consent-title") : null;
    if (!title) {
      return;
    }
    card.setAttribute("role", "group");
    card.setAttribute("aria-label", title.textContent);
    // A visitor typing in the page's own form keeps focus, and their keystrokes.
    const active = document.activeElement;
    if (active && active !== document.body && !active.closest("#agent-app")) {
      return;
    }
    // tabIndex -1 lets the title take focus. Enter cannot activate a title, so a stray
    // Enter answers nothing.
    title.tabIndex = -1;
    title.focus();
  }

  /**
   * Work out what the dialog says for one action: its words from DIALOGS, the readable
   * details and the exact call. This is plain data, so tests can check it.
   *
   * :param item: An action waiting for confirmation, with action, origin, effect and
   *   arguments.
   * :return: The title, sentence, button labels, details, exact call text and the
   *   site's refusal, if any.
   */
  static dialogContent(item) {
    let details = {};
    try {
      details = AssistantMount.reviewDetails(item.action, item.arguments) || {};
    } catch (error) {
      // The dialog then opens the exact call, and the visitor decides.
      console.error("Could not add details to the confirmation dialog", error);
    }
    return {
      ...AssistantMount.DIALOGS[item.action],
      details: details,
      refusal: details.refusal,
      exact: `${item.action} on ${item.origin} (${item.effect})\n${JSON.stringify(item.arguments, null, 2)}`,
    };
  }

  /**
   * Give the readable details of one irreversible action, such as items, total, name,
   * email and what undoing it would cost, from the page's own read-only operations, so
   * no rule is copied here. When the operation's own check refuses the call, return
   * {refusal: reason}, and review() opens no dialog.
   *
   * :param action: The action name.
   * :param args: The action's arguments.
   * :return: Details by label, {refusal: reason}, or {} when the action has none.
   */
  static reviewDetails(action, args) {
    const steps = page.case.steps();
    return {
      "Facts filled in": Object.values(page.case.facts).filter(Boolean).length,
      "Steps done": `${steps.filter((step) => step.done).length} of ${steps.length}`,
    };
  }

  /**
   * Open the confirmation dialog: a question, a plain sentence, the readable details,
   * the exact call under "Technical details", and two buttons.
   *
   * :param content: What the dialog says, from dialogContent().
   * :param resolve: Receives true when the visitor confirms, and false otherwise.
   */
  static openDialog(content, resolve) {
    const dialog = document.createElement("dialog");
    dialog.className = "assistant-review";
    dialog.setAttribute("aria-labelledby", "assistant-review-title");
    const heading = document.createElement("h2");
    heading.id = "assistant-review-title";
    heading.textContent = content.title;
    // Start on the heading, which Enter cannot activate, so a stray Enter confirms nothing.
    heading.tabIndex = -1;
    heading.autofocus = true;
    const sentence = document.createElement("p");
    sentence.textContent = content.sentence;
    dialog.append(heading, sentence);
    const exact = document.createElement("details");
    const exactLabel = document.createElement("summary");
    exactLabel.textContent = "Technical details";
    const exactText = document.createElement("pre");
    exactText.textContent = content.exact;
    exact.append(exactLabel, exactText);
    const entries = Object.entries(content.details);
    if (entries.length) {
      const list = document.createElement("dl");
      for (const [label, value] of entries) {
        const term = document.createElement("dt");
        term.textContent = label;
        const description = document.createElement("dd");
        description.textContent = String(value);
        list.append(term, description);
      }
      dialog.append(list);
    } else {
      // Without readable details, open the exact call, so the visitor still sees it.
      exact.open = true;
    }
    const confirmButton = document.createElement("button");
    confirmButton.textContent = content.confirm;
    confirmButton.addEventListener("click", dialog.close.bind(dialog, "confirm"));
    const declineButton = document.createElement("button");
    declineButton.className = "assistant-decline";
    declineButton.textContent = content.decline;
    declineButton.addEventListener("click", dialog.close.bind(dialog, "decline"));
    // Escape also closes the dialog, without "confirm".
    dialog.addEventListener("close", AssistantMount.finishDialog.bind(null, dialog, resolve));
    dialog.append(exact, confirmButton, declineButton);
    document.body.append(dialog);
    dialog.showModal();
  }

  /**
   * Remove the closed dialog and report the visitor's choice.
   *
   * :param dialog: The dialog that just closed.
   * :param resolve: Receives true when the visitor pressed the confirm button.
   */
  static finishDialog(dialog, resolve) {
    leave(dialog);
    resolve(dialog.returnValue === "confirm");
  }

  /**
   * Put focus back in the chat input when a dialog or the consent card left it on the
   * page body. A chat form disables its controls when it is sent, so focus can fall to
   * the body, and the next Tab would start at the top of the page.
   */
  static keepFocusInChat() {
    if (document.activeElement === document.body || document.activeElement === null) {
      document.querySelector("#ns-input")?.focus();
    }
  }
}

// Boot only in a browser. Node tests import this file to check the dialog's words.
if (typeof window !== "undefined") {
  await AssistantMount.start();
}
