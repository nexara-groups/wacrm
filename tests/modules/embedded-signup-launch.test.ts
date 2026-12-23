import { describe, expect, it } from "vitest";
import {
  embeddedSignupLoginOptions,
  shouldSkipPhoneRegistration,
} from "../../src/modules/whatsapp-onboarding/domain/embedded-signup-launch";

describe("Embedded Signup launch options", () => {
  it("launches Meta Embedded Signup v5 without featureType or sessionInfoVersion", () => {
    const options = embeddedSignupLoginOptions("config_1");
    expect(options.config_id).toBe("config_1");
    expect(options.response_type).toBe("code");
    expect(options.override_default_response_type).toBe(true);
    expect(options.extras).toEqual({ version: "v5" });
    expect(options.extras).not.toHaveProperty("featureType");
    expect(options.extras).not.toHaveProperty("sessionInfoVersion");
  });

  it("skips PIN registration for the coexistence finish event or an existing Business app number", () => {
    expect(shouldSkipPhoneRegistration({ finishEvent: "FINISH" })).toBe(false);
    expect(shouldSkipPhoneRegistration({ finishEvent: "FINISH_ONLY_WABA" })).toBe(false);
    expect(shouldSkipPhoneRegistration({ finishEvent: "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING" })).toBe(true);
    expect(shouldSkipPhoneRegistration({ finishEvent: "FINISH", isOnBizApp: true })).toBe(true);
  });
});
