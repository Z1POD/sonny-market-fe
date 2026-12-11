// The tapped card hands its photo/colour to the product page so the loading state already looks like the product.
export interface ProductPreview { slug: string; title: string; image: string | null; background: string }

let current: ProductPreview | null = null;

export const setProductPreview = (p: ProductPreview) => { current = p; };
export const getProductPreview = (slug: string | undefined): ProductPreview | null => (current && current.slug === slug ? current : null);
