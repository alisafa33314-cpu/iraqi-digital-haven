import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { getProductMetadata } from "./product-metadata.functions";
import { productIdFromPath } from "./product-urls";

export const productMetadataOptions = (path: string) => queryOptions({
  queryKey: ["product-metadata", path],
  staleTime: 30_000,
  queryFn: async () => {
    const id = productIdFromPath(path);
    if (!id) throw notFound();
    const product = await getProductMetadata({ data: { id } });
    if (!product) throw notFound();
    return product;
  },
});