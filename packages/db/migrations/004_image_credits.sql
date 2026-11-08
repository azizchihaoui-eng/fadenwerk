-- Photo credits: who took the photo, linked from the product page and the image credits page.
alter table product_images
  add column credit_name text,
  add column credit_url  text;
