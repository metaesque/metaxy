LLM Unpacking & Mode B Capture Guide:

1. **Section Delimiters:** Each constituent file below is delimited by a
   FILE: <rel_path> banner; nested # METACLAW bundles are flattened into
   canonical <rel_path> entries.
2. **PATCH-First Mode B Edits:** Emit surgical [PATCH:<rel_path>] ...
   [/PATCH:<rel_path>] hunks on existing files >= 12 KB, and reserve full
   [FILE:<rel_path>] ... [/FILE:<rel_path>] blocks for new files or small
   rewrites < 12 KB inside one 5-backtick text fence.
3. **Banner Exclusion:** Never copy ==== or FILE: pack separator banners
   into Mode B write blocks.
