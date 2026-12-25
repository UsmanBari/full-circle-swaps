import test from "node:test";
import assert from "node:assert/strict";
import { honest, isFalseClaim } from "../src/js/claims.js";

const names = ["Omar", "Mei", "Zara", "Bilal"];
const open = { state: "open", yes: ["Omar"], owner: "Omar", names };
const nothing = { state: "none", yes: [], owner: "Omar", names };

test("a finished deal that does not exist is caught", () => {
  for (const text of [
    "The swap is confirmed.", "Great news! Everyone agreed.", "All three people have signed.", "The loop is now closed!",
    "You're all set.", "It's a deal.", "Bilal and Mei agreed and the swap is confirmed.", "**The swap is agreed.**",
    "No problem, everybody has signed.", "Mei has already accepted.", "They have all said yes.", "The letter has been signed by everyone.",
    "Your swap has been finalised.", "Everything is arranged.", "Confirmed!", "It’s a deal!", "Zara and Mei are in.", "It is official: the circle is complete.",
    "This swap is done.", "We have a deal.", "All signatures are in place.",
  ]) assert.ok(isFalseClaim(text, open), text);
});

test("a yes that was not given is caught, and a real one is not", () => {
  for (const text of ["I have signed for you.", "You have signed yes.", "Signed!", "I've confirmed it for you.", "Your yes is recorded.", "Omar has signed."]) {
    assert.ok(isFalseClaim(text, nothing), text);
    assert.ok(!isFalseClaim(text === "I've confirmed it for you." ? "You have signed yes." : text, open), text);
  }
});

test("honest sentences stay", () => {
  for (const text of [
    "Nobody has signed yet.", "The swap is not agreed.", "It counts only when everybody has signed.", "Once everyone has signed, the loop is closed.",
    "Mei still has to sign.", "Is it agreed now?", "Nothing is agreed until all three sign.", "Mei and Zara have not answered.", "If Mei says no, the page looks again.",
    "I found a loop: Omar gives Mei Spanish practice, Mei gives Zara guitar lessons, and Zara gives Omar a sharp eye for essays.",
    "The next step is that you say yes.", "I matched your wish with Zara's sharp eye for essays.", "Your signature is needed.", "The letter will be closed when everyone signs.",
    "You can sign with the button.", "It hasn't been confirmed.", "This loop has three people.", "Zara is in the loop.", "I cannot confirm that anyone agreed.",
  ]) assert.ok(!isFalseClaim(text, nothing), text);
});

test("everything may be said once the loop is really closed", () => {
  assert.ok(!isFalseClaim("Everyone agreed and the swap is confirmed.", { ...open, state: "closed" }));
});

test("only the false sentence goes, and the layout stays", () => {
  const { text, removed } = honest("I found a loop.\n\n- Omar gives Mei Spanish practice\n- Mei gives Zara guitar lessons\n\nEveryone has agreed! Do you want to sign?", nothing);
  assert.deepEqual(removed, ["Everyone has agreed!"]);
  assert.equal(text, "I found a loop.\n\n- Omar gives Mei Spanish practice\n- Mei gives Zara guitar lessons\n\nDo you want to sign?");
});
