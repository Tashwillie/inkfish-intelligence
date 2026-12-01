/** Public surface of the AI gateway. Other modules import only this file. */
export const AI_GATEWAY_MODULE = "ai-gateway" as const;

export {
  searchSignedRecords,
  STUB_EMBEDDING_MODEL,
  storeSignedEmbedding,
  stubEmbedding,
} from "./retrieval";
