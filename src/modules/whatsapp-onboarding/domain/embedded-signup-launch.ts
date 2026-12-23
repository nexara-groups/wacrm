export type EmbeddedSignupLaunchMode = "cloud_api" | "business_app";

export const WHATSAPP_BUSINESS_APP_FEATURE = "whatsapp_business_app_onboarding";

export function embeddedSignupLoginOptions(configId: string, mode: EmbeddedSignupLaunchMode) {
  return {
    config_id: configId,
    response_type: "code" as const,
    override_default_response_type: true,
    extras: {
      setup: {},
      sessionInfoVersion: "3",
      ...(mode === "business_app" ? { featureType: WHATSAPP_BUSINESS_APP_FEATURE } : {}),
    },
  };
}

export function shouldSkipPhoneRegistration(input: {
  finishEvent?: string | null;
  isOnBizApp?: boolean | null;
}): boolean {
  return input.finishEvent === "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING" || input.isOnBizApp === true;
}
