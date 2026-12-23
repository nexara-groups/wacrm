import { describe, expect, it } from "vitest";
import {
  embeddedSignupLoginOptions,
  shouldSkipPhoneRegistration,
} from "../../src/modules/whatsapp-onboarding/domain/embedded-signup-launch";

describe("Embedded Signup launch options", () => {
  it("launches standard Cloud API onboarding without the coexistence feature type", () => {
    const options = embeddedSignupLoginOptions("config_1", "cloud_api");
    expect(options.config_id).toBe("config_1");
    expect(options.response_type).toBe("code");
    expect(options.override_default_response_type).toBe(true);
    expect(options.extras.sessionInfoVersion).toBe("3");
    expect(options.extras).not.toHaveProperty("featureType");
  });

  it("launches WhatsApp Business App coexistence with featureType whatsapp_business_app_onboarding", () => {
    const options = embeddedSignupLoginOptions("config_1", "business_app");
    expect(options.extras.featureType).toBe("whatsapp_business_app_onboarding");
    expect(options.extras.sessionInfoVersion).toBe("3");
  });

  it("skips PIN registration for the coexistence finish event or an existing Business app number", () => {
    expect(shouldSkipPhoneRegistration({ finishEvent: "FINISH" })).toBe(false);
    expect(shouldSkipPhoneRegistration({ finishEvent: "FINISH_ONLY_WABA" })).toBe(false);
    expect(shouldSkipPhoneRegistration({ finishEvent: "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING" })).toBe(true);
    expect(shouldSkipPhoneRegistration({ finishEvent: "FINISH", isOnBizApp: true })).toBe(true);
  });
});
