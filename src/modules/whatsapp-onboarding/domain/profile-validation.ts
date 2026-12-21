import { AppError } from "../../../shared/errors";
import { isMetaVertical, type BusinessProfileInput } from "./types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateBusinessProfile(input: BusinessProfileInput): BusinessProfileInput {
  if (input.about !== undefined && input.about.length > 139) {
    throw AppError.validation("About must be 139 characters or fewer.");
  }
  if (input.description !== undefined && input.description.length > 512) {
    throw AppError.validation("Description must be 512 characters or fewer.");
  }
  if (input.address !== undefined && input.address.length > 256) {
    throw AppError.validation("Address must be 256 characters or fewer.");
  }
  if (input.email !== undefined && input.email.length > 0) {
    if (input.email.length > 128) throw AppError.validation("Email must be 128 characters or fewer.");
    if (!EMAIL_RE.test(input.email)) throw AppError.validation("Email is not valid.");
  }
  if (input.vertical !== undefined && input.vertical.length > 0 && !isMetaVertical(input.vertical)) {
    throw AppError.validation("Business category must be an official Meta vertical.");
  }
  if (input.websites) {
    if (input.websites.length > 2) {
      throw AppError.validation("WhatsApp Business Profile allows at most 2 websites.");
    }
    for (const site of input.websites) {
      let url: URL;
      try {
        url = new URL(site);
      } catch {
        throw AppError.validation("Each website must be a valid HTTPS URL.");
      }
      if (url.protocol !== "https:") {
        throw AppError.validation("Each website must use HTTPS.");
      }
    }
  }
  return input;
}

export function validateProfilePhoto(contentType: string, byteLength: number): void {
  if (contentType !== "image/jpeg" && contentType !== "image/png") {
    throw AppError.validation("Profile photo must be a JPEG or PNG image.");
  }
  if (byteLength < 1 || byteLength > 5 * 1024 * 1024) {
    throw AppError.validation("Profile photo must be 5 MB or smaller.");
  }
}
