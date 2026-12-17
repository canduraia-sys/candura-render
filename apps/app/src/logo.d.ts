/** O logo do build (`apps/app/logo.ts`): a URL do arquivo do `VITE_CANDURA_LOGO`, ou `undefined` sem ele. */
declare module "virtual:candura-logo" {
  const logo: string | undefined;
  export default logo;
}
