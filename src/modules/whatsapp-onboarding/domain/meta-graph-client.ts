export interface MetaTokenExchange {
  readonly accessToken: string;
  readonly expiresIn?: number;
}

export interface MetaPhoneInfo {
  readonly id: string;
  readonly displayPhoneNumber: string;
  readonly verifiedName?: string;
  readonly isOnBizApp?: boolean;
  readonly platformType?: string;
}

export interface MetaBusinessProfile {
  readonly about?: string;
  readonly address?: string;
  readonly description?: string;
  readonly email?: string;
  readonly profilePictureUrl?: string;
  readonly websites?: readonly string[];
  readonly vertical?: string;
}

export interface MetaGraphClient {
  exchangeCode(code: string): Promise<MetaTokenExchange>;
  listPhoneNumbers(wabaId: string, accessToken: string): Promise<readonly MetaPhoneInfo[]>;
  registerPhone(phoneNumberId: string, accessToken: string, pin?: string): Promise<void>;
  subscribeWaba(wabaId: string, accessToken: string): Promise<void>;
  getPhoneInfo(phoneNumberId: string, accessToken: string): Promise<MetaPhoneInfo>;
  getBusinessProfile(phoneNumberId: string, accessToken: string): Promise<MetaBusinessProfile>;
  updateBusinessProfile(
    phoneNumberId: string,
    accessToken: string,
    profile: MetaBusinessProfile,
  ): Promise<void>;
  uploadProfilePhoto(input: {
    accessToken: string;
    bytes: ArrayBuffer;
    contentType: string;
    filename: string;
  }): Promise<string>;
  setProfilePictureHandle(
    phoneNumberId: string,
    accessToken: string,
    handle: string,
  ): Promise<void>;
}
