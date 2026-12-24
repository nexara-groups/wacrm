export function embeddedSignupLoginOptions(configId: string) {
  return {
    config_id: configId,
    response_type: "code" as const,
    override_default_response_type: true,
    extras: {
      version: "v5",
    },
  };
}

export function shouldSkipPhoneRegistration(input: {
  finishEvent?: string | null;
  isOnBizApp?: boolean | null;
}): boolean {
  return input.finishEvent === "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING" || input.isOnBizApp === true;
}
