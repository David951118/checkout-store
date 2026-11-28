/** The only module that reads the build-time environment. */
export const config = {
  apiUrl: import.meta.env.VITE_API_URL as string,
  gatewayUrl: import.meta.env.VITE_PAYMENT_GATEWAY_URL as string,
  /** Public key: safe to ship to the browser, it can only tokenize cards. */
  gatewayPublicKey: import.meta.env.VITE_PAYMENT_GATEWAY_PUBLIC_KEY as string,
}
