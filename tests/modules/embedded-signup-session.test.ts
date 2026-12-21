import { describe, expect, it, vi } from "vitest";
import {
  EmbeddedSignupGate,
  parseEmbeddedSignupMessage,
} from "../../src/modules/whatsapp-onboarding/domain/embedded-signup-session";

const finish = {
  type: "WA_EMBEDDED_SIGNUP",
  event: "FINISH",
  data: { waba_id: "waba_1", phone_number_id: "pn_1", business_id: "biz_1" },
};

describe("Embedded Signup session gate", () => {
  it("exchanges when the FINISH message arrives before the login code", () => {
    const onReady = vi.fn();
    const gate = new EmbeddedSignupGate(onReady);
    const session = parseEmbeddedSignupMessage(finish);
    expect(session?.phoneNumberId).toBe("pn_1");
    gate.receiveSession(session!);
    expect(onReady).not.toHaveBeenCalled();
    gate.receiveCode("auth-code");
    expect(onReady).toHaveBeenCalledWith({ code: "auth-code", session });
  });

  it("exchanges when the login code arrives before the FINISH message", () => {
    const onReady = vi.fn();
    const gate = new EmbeddedSignupGate(onReady);
    gate.receiveCode("auth-code");
    expect(onReady).not.toHaveBeenCalled();
    gate.receiveSession(parseEmbeddedSignupMessage(JSON.parse(JSON.stringify(finish)))!);
    expect(onReady).toHaveBeenCalledOnce();
    expect(onReady.mock.calls[0]?.[0].code).toBe("auth-code");
  });

  it.each([
    ["FINISH_ONLY_WABA", { waba_id: "waba_2" }],
    ["FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING", { waba_id: "waba_3", phone_number_id: "pn_3" }],
  ])("accepts %s and still exchanges without a phone id when omitted", (event, data) => {
    const onReady = vi.fn();
    const gate = new EmbeddedSignupGate(onReady);
    const session = parseEmbeddedSignupMessage({ type: "WA_EMBEDDED_SIGNUP", event, data });
    expect(session?.wabaId).toBe(data.waba_id);
    gate.receiveCode("code");
    gate.receiveSession(session!);
    expect(onReady).toHaveBeenCalledOnce();
    expect(onReady.mock.calls[0]?.[0].session.event).toBe(event);
  });

  it("ignores unrelated Facebook messages", () => {
    expect(parseEmbeddedSignupMessage({ type: "other", event: "FINISH" })).toBeNull();
    expect(parseEmbeddedSignupMessage({ type: "WA_EMBEDDED_SIGNUP", event: "CANCEL", data: {} })).toBeNull();
  });
});
