import { config } from '../runtime-config'
import type { Acceptance, CardInput, TokenizedCard } from '../types'
import { digitsOnly, parseExpiry } from '../utils/card'
import { requestJson } from './http'

interface MerchantResponse {
  data: {
    presigned_acceptance: { acceptance_token: string; permalink: string }
    presigned_personal_data_auth: { acceptance_token: string; permalink: string }
  }
}

interface CardTokenResponse {
  data: { id: string; brand: string; last_four: string }
}

/** Terms the customer has to accept before paying. */
export const fetchAcceptance = async (): Promise<Acceptance> => {
  const { data } = await requestJson<MerchantResponse>(
    `${config.gatewayUrl}/merchants/${config.gatewayPublicKey}`,
  )
  return {
    acceptanceToken: data.presigned_acceptance.acceptance_token,
    personalDataAuthToken: data.presigned_personal_data_auth.acceptance_token,
    termsUrl: data.presigned_acceptance.permalink,
    personalDataUrl: data.presigned_personal_data_auth.permalink,
  }
}

/**
 * Sends the card straight from the browser to the gateway and gets a token
 * back. The card number and the CVC never touch our own backend.
 */
export const tokenizeCard = async (
  card: CardInput,
  installments: number,
): Promise<TokenizedCard> => {
  const expiry = parseExpiry(card.expiry)
  const { data } = await requestJson<CardTokenResponse>(
    `${config.gatewayUrl}/tokens/cards`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.gatewayPublicKey}` },
      body: JSON.stringify({
        number: digitsOnly(card.number),
        cvc: card.cvc,
        exp_month: expiry?.month,
        exp_year: expiry?.year,
        card_holder: card.holder.trim(),
      }),
    },
  )
  return {
    token: data.id,
    brand: data.brand,
    lastFour: data.last_four,
    holder: card.holder.trim(),
    installments,
  }
}
