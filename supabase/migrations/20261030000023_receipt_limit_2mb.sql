-- Receipts are limited to 2 MB (was 5 MB), matching RECEIPT_MAX_BYTES in the web app. Files already stored stay as they are.
update storage.buckets set file_size_limit = 2097152 where id = 'receipts';
