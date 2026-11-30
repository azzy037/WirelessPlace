import "server-only";

/**
 * SMS behind an interface. Default is a no-op so nothing is sent until the
 * owner sets SMS_PROVIDER=twilio and the TWILIO_* keys.
 */
export interface SmsProvider {
  readonly name: string;
  send(toE164: string, body: string): Promise<boolean>;
}

class NoopSms implements SmsProvider {
  readonly name = "none";
  async send() {
    console.info("[sms] skipped (SMS_PROVIDER=none)");
    return false;
  }
}

class TwilioSms implements SmsProvider {
  readonly name = "twilio";
  constructor(private sid: string, private token: string, private from: string) {}
  async send(toE164: string, body: string) {
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${this.sid}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${this.sid}:${this.token}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ To: toE164, From: this.from, Body: body }),
    });
    if (!res.ok) console.error(`[sms] twilio error ${res.status}`);
    return res.ok;
  }
}

let provider: SmsProvider | null = null;

export function getSmsProvider(): SmsProvider {
  if (provider) return provider;
  const { SMS_PROVIDER, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER } = process.env;
  provider =
    SMS_PROVIDER === "twilio" && TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN && TWILIO_FROM_NUMBER
      ? new TwilioSms(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER)
      : new NoopSms();
  return provider;
}

export function smsEnabled() {
  return getSmsProvider().name !== "none";
}

/** 10-digit US number -> E.164 */
export function toE164(tenDigits: string) {
  return `+1${tenDigits}`;
}
