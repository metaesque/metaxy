;;; mxy-chatx-prompt.el --- 80-Column @@PROMPT / @@EXEC Bridge for MetaClaw GemX -*- lexical-binding: t; -*-

;; Owner: Wade Holst, PhD (Metaxy Research Inc.)
;; Unbound sparse keymap mxy-chatx-prompt-map:
;;   n -> insert <= 76-col @@PROMPT span
;;   s -> stage @@PROMPT span at point in Gemini composer (C-u focuses browser)
;;   g -> send @@PROMPT span at point in Gemini (C-u focuses browser)
;;   p -> insert <= 76-col @@EXEC span
;;   e -> run @@EXEC at point (or next [EXEC]) and stage output (C-u focuses browser)
;;   x -> run @@EXEC at point (or next [EXEC]) and auto-send output (C-u focuses browser)
;;   h -> stage ACOK Two-Step Clean-Room Handoff prompt (C-u focuses browser)
;;   q -> open newest quarantine ERRORS.txt inside PROJECTS_ROOT
;;   t -> switch open Gemini Chrome tab silently (C-u raises Chrome window)

(require 'cl-lib)
(require 'subr-x)

(defgroup mxy-chatx-prompt nil
  "MetaClaw 80-column Emacs @@PROMPT and human-only @@EXEC bridge."
  :group 'tools)

(defconst mxy-chatx-max-span-columns 76
  "Hard column ceiling for @@PROMPT and @@EXEC header and closer lines.")

(defconst mxy-chatx-idle-refresh-delay 0.30
  "Coalesced idle delay in seconds before rescanning dirty span overlays.")

(defvar mxy-chatx--library-file
  (or load-file-name buffer-file-name)
  "Path to config/emacs/mxy-chatx-prompt.el captured when loaded.")

(defun mxy-chatx-resolve-projects-root (&optional source-file)
  "Resolve PROJECTS_ROOT two levels above config/emacs from SOURCE-FILE."
  (let* ((this-file (or source-file
                        mxy-chatx--library-file
                        load-file-name
                        (locate-library "mxy-chatx-prompt")
                        buffer-file-name))
         (emacs-dir (and this-file
                         (file-name-directory (expand-file-name this-file)))))
    (if emacs-dir
        (directory-file-name (expand-file-name "../.." emacs-dir))
      (expand-file-name "~/src/projects"))))

(defcustom mxy-chatx-python-program (or (executable-find "python3") "python3")
  "Python 3 interpreter used to invoke chatx_prompt.py and chatx_exec.py."
  :type 'string
  :group 'mxy-chatx-prompt)

(defcustom mxy-chatx-projects-root (mxy-chatx-resolve-projects-root)
  "Resolved PROJECTS_ROOT anchored relative to config/emacs/mxy-chatx-prompt.el."
  :type 'directory
  :group 'mxy-chatx-prompt)

(defcustom mxy-chatx-bridge-url "http://127.0.0.1:8766"
  "Base URL for the local hodo-serve companion HTTP daemon."
  :type 'string
  :group 'mxy-chatx-prompt)

(defface mxy-chatx-pending-face
  '((t :foreground "#fbbf24" :background "#3b2f0b" :weight bold))
  "Amber overlay face for unstaged PENDING @@PROMPT spans."
  :group 'mxy-chatx-prompt)

(defface mxy-chatx-staged-face
  '((t :foreground "#38bdf8" :background "#0c2d48" :weight bold))
  "Cyan overlay face for STAGED @@PROMPT spans matching buffer text."
  :group 'mxy-chatx-prompt)

(defface mxy-chatx-sent-face
  '((t :foreground "#4ade80" :background "#0d3320" :weight bold))
  "Green overlay face for SENT @@PROMPT spans matching buffer text."
  :group 'mxy-chatx-prompt)

(defface mxy-chatx-modified-face
  '((t :foreground "#fb923c" :background "#431c07" :weight bold))
  "Orange overlay face when a STAGED or SENT span body has been edited."
  :group 'mxy-chatx-prompt)

(defvar-local mxy-chatx--span-overlays nil
  "Buffer-local list of active MetaClaw span status overlays.")

(defvar-local mxy-chatx--span-body-hashes nil
  "Buffer-local hash table mapping stamped status tokens to SHA-1 body digests.")

(defvar-local mxy-chatx--overlay-hook-installed nil
  "Non-nil once mxy-chatx--after-change-refresh is attached to current buffer.")

(defvar-local mxy-chatx--suppress-after-change nil
  "Non-nil while internal header stamping mutates buffer text.")

(defvar-local mxy-chatx--dirty-beg nil
  "Minimum dirty buffer position accumulated since last overlay refresh.")

(defvar-local mxy-chatx--dirty-end nil
  "Maximum dirty buffer position accumulated since last overlay refresh.")

(defvar-local mxy-chatx--idle-timer nil
  "Coalesced 0.30s idle timer scheduled for local dirty-span overlay refresh.")

(defconst mxy-chatx--fence-line-re
  "^[ \t]*\\(\x60\\{3,6\\}\\|~\\{3,6\\}\\)\\(.*\\)$"
  "Regexp matching CommonMark 3-to-6 backtick or tilde fence lines.")

(defconst mxy-chatx--span-open-re
  "^@@\\(PROMPT\\|EXEC\\)\\b"
  "Regexp matching column-0 @@PROMPT or @@EXEC span headers.")

(defconst mxy-chatx--span-close-re
  "\\`@@\\(?:END\\(?:_\\(?:PROMPT\\|EXEC\\)\\)?\\|/\\(?:PROMPT\\|EXEC\\)\\)\\(?:[ \t]+[-=]+\\)?[ \t]*\\'"
  "Regexp matching @@END or @@/PROMPT or @@/EXEC closer lines.")

(defconst mxy-chatx--span-close-line-re
  "^@@\\(?:END\\(?:_\\(?:PROMPT\\|EXEC\\)\\)?\\|/\\(?:PROMPT\\|EXEC\\)\\)\\(?:[ \t]+[-=]+\\)?[ \t]*$"
  "Line-anchored regexp matching @@END or @@/PROMPT or @@/EXEC closer lines.")

(defun mxy-chatx-reload-config ()
  "Reload mxy-chatx-prompt.el from disk and force-refresh mxy-chatx-projects-root."
  (interactive)
  (let* ((el-file (or (and mxy-chatx--library-file (file-exists-p mxy-chatx--library-file)
                           mxy-chatx--library-file)
                      (locate-library "mxy-chatx-prompt")
                      (expand-file-name "config/emacs/mxy-chatx-prompt.el"
                                        mxy-chatx-projects-root))))
    (unless (and el-file (file-exists-p el-file))
      (error "Cannot locate mxy-chatx-prompt.el to reload"))
    (setq mxy-chatx--library-file (expand-file-name el-file))
    (load-file mxy-chatx--library-file)
    (setq mxy-chatx-projects-root (mxy-chatx-resolve-projects-root mxy-chatx--library-file))
    (message "Reloaded mxy-chatx-prompt (PROJECTS_ROOT=%s)" mxy-chatx-projects-root)
    mxy-chatx-projects-root))

(defun mxy-chatx--script-path (rel-script)
  "Resolve REL-SCRIPT beneath mxy-chatx-projects-root."
  (expand-file-name rel-script mxy-chatx-projects-root))

(defun mxy-chatx--run-cli (rel-script args)
  "Invoke REL-SCRIPT with ARGS synchronously and echo concise status."
  (let ((script (mxy-chatx--script-path rel-script)))
    (with-temp-buffer
      (let ((exit-code
             (apply #'call-process
                    mxy-chatx-python-program
                    nil t nil
                    script
                    "--projects-root" mxy-chatx-projects-root
                    "--bridge-url" mxy-chatx-bridge-url
                    args))
            (output (string-trim (buffer-string))))
        (if (zerop exit-code)
            (when (> (length output) 0)
              (message "%s" output))
          (error "mxy-chatx failed (%d): %s" exit-code output))
        output))))

(defun mxy-chatx--with-current-buffer-temp-file (fn)
  "Write current buffer contents to a temp file and pass path + line to FN."
  (let ((line-no (line-number-at-pos (point) t))
        (tmp-file (make-temp-file "mxy-chatx-buf-" nil ".md")))
    (unwind-protect
        (progn
          (write-region (point-min) (point-max) tmp-file nil 'silent)
          (funcall fn tmp-file line-no))
      (when (file-exists-p tmp-file)
        (delete-file tmp-file)))))

(defun mxy-chatx--focus-args (focus-browser)
  "Return CLI flag list keeping OS focus in Emacs unless FOCUS-BROWSER is non-nil."
  (if focus-browser (list "--focus-browser") nil))

(defun mxy-chatx-format-stamped-header (header-line status-val)
  "Return HEADER-LINE stamped with status=STATUS-VAL within <= 76 columns."
  (let* ((clean (replace-regexp-in-string "[\r\n].*\\'" "" (or header-line "")))
         (max-w mxy-chatx-max-span-columns))
    (unless (string-match "\\`@@\\(PROMPT\\|EXEC\\)\\(?:[ \t]+\\(.*\\)\\)?\\'" clean)
      (error "Not an @@PROMPT or @@EXEC header line: %s" clean))
    (let* ((kind (upcase (match-string 1 clean)))
           (raw-tail (or (match-string 2 clean) ""))
           (no-rule (string-trim (replace-regexp-in-string "[ \t]+[-=]\\{2,\\}[ \t]*\\'" "" raw-tail)))
           (no-stat (string-trim (replace-regexp-in-string "\\(?:\\`\\|[ \t]+\\)status=[^ \t]+" "" no-rule)))
           (stat-tok (concat "status=" (replace-regexp-in-string "[ \t]+" "" (or status-val "PENDING"))))
           (core (if (> (length no-stat) 0)
                     (format "@@%s %s %s" kind no-stat stat-tok)
                   (format "@@%s %s" kind stat-tok))))
      (when (> (length core) max-w)
        (let ((no-title (string-trim
                         (replace-regexp-in-string
                          "\\(?:\\`\\|[ \t]+\\)title=\\(?:\"[^\"]*\"\\|'[^']*'\\|[^ \t]+\\)"
                          "" no-stat))))
          (setq core (if (> (length no-title) 0)
                         (format "@@%s %s %s" kind no-title stat-tok)
                       (format "@@%s %s" kind stat-tok)))))
      (when (> (length core) max-w)
        (let ((gear (if (string-match "\\[\\(HIGH\\|MED\\|LOW\\|NONE\\)\\]" no-stat)
                        (concat " [" (upcase (match-string 1 no-stat)) "]")
                      ""))
              (tgt (if (string-match "\\b\\(target\\|cwd\\)=\\([^ \t]+\\)" no-stat)
                       (format " %s=%s" (match-string 1 no-stat) (match-string 2 no-stat))
                     "")))
          (setq core (format "@@%s%s%s %s" kind gear tgt stat-tok))))
      (if (> (length core) max-w)
          (substring (format "@@%s %s" kind stat-tok) 0 (min max-w (length (format "@@%s %s" kind stat-tok))))
        (let ((rem (- max-w (length core))))
          (if (>= rem 3)
              (concat core " " (make-string (1- rem) ?-))
            core))))))

(defun mxy-chatx--scan-spans-from (scan-beg min-stop &optional start-line)
  "Scan fence-safely from SCAN-BEG past MIN-STOP until open spans close."
  (save-excursion
    (goto-char scan-beg)
    (beginning-of-line)
    (let ((actual-beg (point))
          (spans nil)
          (fence-ch nil)
          (fence-len 0)
          (cur nil)
          (ln start-line))
      (while (and (not (eobp))
                  (or (< (point) min-stop) cur fence-ch))
        (let* ((bol (line-beginning-position))
               (eol (line-end-position))
               (line (buffer-substring-no-properties bol eol)))
          (cond
           ((string-match mxy-chatx--fence-line-re line)
            (let ((m-str (match-string 1 line))
                  (rest (string-trim (match-string 2 line))))
              (cond
               ((null fence-ch)
                (setq fence-ch (aref m-str 0)
                      fence-len (length m-str)))
               ((and (= fence-ch (aref m-str 0))
                     (>= (length m-str) fence-len)
                     (string-empty-p rest))
                (setq fence-ch nil
                      fence-len 0)))))
           ((null fence-ch)
            (cond
             ((and (null cur)
                   (string-match "\\`@@\\(PROMPT\\|EXEC\\)\\b" line))
              (setq cur (list :kind (upcase (match-string 1 line))
                              :start-line ln
                              :hdr-beg bol
                              :hdr-end eol
                              :header line
                              :body-beg (min (point-max) (1+ eol)))))
             ((and cur (string-match mxy-chatx--span-close-re line))
              (let* ((body-end (max (plist-get cur :body-beg) (1- bol)))
                     (body-str (buffer-substring-no-properties
                                (plist-get cur :body-beg) body-end)))
                (when ln
                  (setq cur (plist-put cur :end-line ln)))
                (setq cur (plist-put cur :close-end eol))
                (setq cur (plist-put cur :body body-str))
                (push cur spans)
                (setq cur nil)))))))
        (forward-line 1)
        (when ln
          (setq ln (1+ ln))))
      (list :beg actual-beg :end (point) :spans (nreverse spans)))))

(defun mxy-chatx--collect-buffer-spans ()
  "Scan current buffer fence-safely in O(N) and return plist entries for spans."
  (plist-get (mxy-chatx--scan-spans-from (point-min) (point-max) 1) :spans))

(defun mxy-chatx--find-enclosing-scan-beg (dirty-beg)
  "Locate the start of the enclosing @@PROMPT or @@EXEC span around DIRTY-BEG."
  (save-excursion
    (goto-char (min (point-max) (max (point-min) dirty-beg)))
    (let* ((dirty-bol (line-beginning-position))
           (search-from (min (point-max) (1+ (line-end-position))))
           (cand-hdr nil))
      (goto-char search-from)
      (setq cand-hdr (re-search-backward mxy-chatx--span-open-re nil t))
      (if (null cand-hdr)
          (point-min)
        ;; Step back to outer header if cand-hdr sits inside an unclosed outer span.
        (let (( stepped t ))
          (while stepped
            (setq stepped nil)
            (save-excursion
              (goto-char cand-hdr)
              (when (re-search-backward
                     "^@@\\(?:PROMPT\\|EXEC\\|END\\(?:_\\(?:PROMPT\\|EXEC\\)\\)?\\|/\\(?:PROMPT\\|EXEC\\)\\)\\b"
                     nil t)
                (when (looking-at mxy-chatx--span-open-re)
                  (setq cand-hdr (point)
                        stepped t))))))
        (let* ((probe (mxy-chatx--scan-spans-from cand-hdr (1+ cand-hdr) nil))
               (first-span (car (plist-get probe :spans)))
               (close-end (and first-span (plist-get first-span :close-end))))
          (if (and close-end (< close-end dirty-bol))
              dirty-bol
            cand-hdr))))))

(defun mxy-chatx--find-enclosing-scan-stop (dirty-end)
  "Locate the minimum stop position at or after DIRTY-END's enclosing closer."
  (save-excursion
    (goto-char (min (point-max) (max (point-min) dirty-end)))
    (beginning-of-line)
    (if (re-search-forward mxy-chatx--span-close-line-re nil t)
        (min (point-max) (1+ (line-end-position)))
      (point-max))))

(defun mxy-chatx--find-prompt-span-for-line (target-line)
  "Select the @@PROMPT span enclosing TARGET-LINE or nearest preceding span."
  (let* ((all-spans (cl-remove-if-not
                     (lambda (s) (equal (plist-get s :kind) "PROMPT"))
                     (mxy-chatx--collect-buffer-spans)))
         (enclosing (cl-find-if
                     (lambda (s)
                       (and (<= (plist-get s :start-line) target-line)
                            (>= (plist-get s :end-line) target-line)))
                     all-spans))
         (preceding (cl-remove-if-not
                     (lambda (s) (<= (plist-get s :end-line) target-line))
                     all-spans)))
    (or enclosing (car (last preceding)) (car all-spans))))

(defun mxy-chatx--ensure-hash-table ()
  "Ensure buffer-local mxy-chatx--span-body-hashes table exists."
  (unless (hash-table-p mxy-chatx--span-body-hashes)
    (setq mxy-chatx--span-body-hashes (make-hash-table :test #'equal)))
  mxy-chatx--span-body-hashes)

(defun mxy-chatx--span-status-info (span &optional existing-ov)
  "Return (STATE FACE BADGE RAW-STATUS BASELINE-SHA) for SPAN in-process."
  (let* ((hdr (plist-get span :header))
         (raw-status (if (string-match "\\(?:\\`\\|[ \t]+\\)status=\\([^ \t]+\\)" hdr)
                         (match-string 1 hdr)
                       "PENDING"))
         (up (upcase raw-status)))
    (cond
     ((or (string-prefix-p "STAGED" up) (string-prefix-p "SENT" up))
      (let* ((body (or (plist-get span :body) ""))
             (body-sha (secure-hash 'sha1 body))
             (hashes (mxy-chatx--ensure-hash-table))
             (ov-sha (and (overlayp existing-ov)
                          (equal (overlay-get existing-ov 'mxy-chatx-status-token) raw-status)
                          (overlay-get existing-ov 'mxy-chatx-baseline-sha)))
             (saved-sha (or ov-sha (gethash raw-status hashes))))
        (unless saved-sha
          (setq saved-sha body-sha)
          (puthash raw-status saved-sha hashes))
        (if (not (equal saved-sha body-sha))
            (list 'MODIFIED 'mxy-chatx-modified-face " [MODIFIED]" raw-status saved-sha)
          (if (string-prefix-p "SENT" up)
              (list 'SENT 'mxy-chatx-sent-face "" raw-status saved-sha)
            (list 'STAGED 'mxy-chatx-staged-face "" raw-status saved-sha)))))
     ((string-prefix-p "MODIFIED" up)
      (list 'MODIFIED 'mxy-chatx-modified-face "" raw-status nil))
     (t
      (list 'PENDING 'mxy-chatx-pending-face " [PENDING]" raw-status nil)))))

(defun mxy-chatx--apply-overlay-props (ov hdr-beg hdr-end info)
  "Move OV to [HDR-BEG, HDR-END] and apply status INFO in place."
  (pcase-let ((`(,state ,face ,badge ,raw-status ,saved-sha) info))
    (unless (and (eq (overlay-buffer ov) (current-buffer))
                 (= (overlay-start ov) hdr-beg)
                 (= (overlay-end ov) hdr-end))
      (move-overlay ov hdr-beg hdr-end (current-buffer)))
    (overlay-put ov 'mxy-chatx-overlay t)
    (overlay-put ov 'mxy-chatx-state state)
    (overlay-put ov 'mxy-chatx-status-token raw-status)
    (overlay-put ov 'mxy-chatx-baseline-sha saved-sha)
    (overlay-put ov 'face face)
    (overlay-put ov 'after-string
                 (if (> (length badge) 0)
                     (propertize badge 'face face)
                   nil))
    ov))

(defun mxy-chatx--sync-region-overlays (reg-beg reg-end spans)
  "Reuse or create PROMPT overlays within [REG-BEG, REG-END) and prune stale ones."
  (let* ((query-end (min (point-max) (max (1+ reg-beg) reg-end)))
         (in-range-p (lambda (ov)
                       (and (overlayp ov)
                            (eq (overlay-buffer ov) (current-buffer))
                            (overlay-get ov 'mxy-chatx-overlay)
                            (if (< reg-beg reg-end)
                                (and (>= (overlay-start ov) reg-beg)
                                     (< (overlay-start ov) reg-end))
                              (= (overlay-start ov) reg-beg)))))
         (pool (cl-remove-if-not in-range-p (overlays-in reg-beg query-end)))
         (prompt-spans (cl-remove-if-not
                        (lambda (s) (equal (plist-get s :kind) "PROMPT"))
                        spans)))
    (dolist (span prompt-spans)
      (let* ((hdr-beg (plist-get span :hdr-beg))
             (hdr-end (plist-get span :hdr-end))
             (reuse (or (cl-find-if (lambda (ov) (= (overlay-start ov) hdr-beg)) pool)
                        (car pool)))
             (info (mxy-chatx--span-status-info span reuse)))
        (if reuse
            (progn
              (setq pool (delq reuse pool))
              (mxy-chatx--apply-overlay-props reuse hdr-beg hdr-end info))
          (let ((ov (make-overlay hdr-beg hdr-end (current-buffer) nil nil)))
            (mxy-chatx--apply-overlay-props ov hdr-beg hdr-end info)
            (push ov mxy-chatx--span-overlays)))))
    (dolist (stale pool)
      (setq mxy-chatx--span-overlays (delq stale mxy-chatx--span-overlays))
      (delete-overlay stale))
    (setq mxy-chatx--span-overlays
          (sort (cl-remove-if-not
                 (lambda (ov) (and (overlayp ov) (eq (overlay-buffer ov) (current-buffer))))
                 mxy-chatx--span-overlays)
                (lambda (a b) (< (overlay-start a) (overlay-start b)))))))

(defun mxy-chatx--cancel-idle-timer ()
  "Cancel any pending buffer-local idle overlay timer."
  (when (timerp mxy-chatx--idle-timer)
    (cancel-timer mxy-chatx--idle-timer))
  (setq mxy-chatx--idle-timer nil))

(defun mxy-chatx-clear-overlays ()
  "Delete all MetaClaw visual span overlays and cancel pending idle timers."
  (interactive)
  (mxy-chatx--cancel-idle-timer)
  (setq mxy-chatx--dirty-beg nil
        mxy-chatx--dirty-end nil)
  (mapc #'delete-overlay mxy-chatx--span-overlays)
  (setq mxy-chatx--span-overlays nil))

(defun mxy-chatx-refresh-overlays ()
  "Recompute colorized PENDING, STAGED, SENT, and MODIFIED overlays across buffer."
  (interactive)
  (mxy-chatx--cancel-idle-timer)
  (setq mxy-chatx--dirty-beg nil
        mxy-chatx--dirty-end nil)
  (let* ((scan (mxy-chatx--scan-spans-from (point-min) (point-max) nil))
         (beg (plist-get scan :beg))
         (end (plist-get scan :end))
         (spans (plist-get scan :spans)))
    (mxy-chatx--sync-region-overlays beg end spans)))

(defun mxy-chatx--idle-refresh-buffer (buf)
  "Rescan only the enclosing span around dirty bounds in BUF on idle timer."
  (when (buffer-live-p buf)
    (with-current-buffer buf
      (setq mxy-chatx--idle-timer nil)
      (when (and mxy-chatx--overlay-hook-installed
                 mxy-chatx--dirty-beg
                 mxy-chatx--dirty-end)
        (let ((d-beg (max (point-min) (min (point-max) mxy-chatx--dirty-beg)))
              (d-end (max (point-min) (min (point-max) mxy-chatx--dirty-end))))
          (setq mxy-chatx--dirty-beg nil
                mxy-chatx--dirty-end nil)
          (ignore-errors
            (let* ((scan-beg (mxy-chatx--find-enclosing-scan-beg d-beg))
                   (min-stop (mxy-chatx--find-enclosing-scan-stop d-end))
                   (scan (mxy-chatx--scan-spans-from scan-beg min-stop nil)))
              (mxy-chatx--sync-region-overlays
               (plist-get scan :beg)
               (plist-get scan :end)
               (plist-get scan :spans)))))))))

(defun mxy-chatx--after-change-refresh (&optional beg end _old-len)
  "Record dirty region bounds in O(1) and coalesce one 0.30s idle timer."
  (when (and mxy-chatx--overlay-hook-installed
             (not mxy-chatx--suppress-after-change))
    (let ((b (or beg (point-min)))
          (e (or end (point-max))))
      (setq mxy-chatx--dirty-beg
            (if mxy-chatx--dirty-beg (min mxy-chatx--dirty-beg b) b)
            mxy-chatx--dirty-end
            (if mxy-chatx--dirty-end (max mxy-chatx--dirty-end e) e))
      (unless (timerp mxy-chatx--idle-timer)
        (setq mxy-chatx--idle-timer
              (run-with-idle-timer
               mxy-chatx-idle-refresh-delay nil
               #'mxy-chatx--idle-refresh-buffer (current-buffer)))))))

(defun mxy-chatx--enable-buffer-overlays ()
  "Attach O(1) after-change hook in current buffer and render span overlays."
  (unless mxy-chatx--overlay-hook-installed
    (setq mxy-chatx--overlay-hook-installed t)
    (add-hook 'after-change-functions #'mxy-chatx--after-change-refresh nil t)
    (add-hook 'kill-buffer-hook #'mxy-chatx--cancel-idle-timer nil t))
  (mxy-chatx-refresh-overlays))

(defun mxy-chatx--stamp-span-at-line (line-no verb)
  "Stamp @@PROMPT header at LINE-NO with VERB@HH:MM and record SHA-1 in-process."
  (let ((span (mxy-chatx--find-prompt-span-for-line line-no)))
    (when span
      (let* ((hhmm (format-time-string "%H:%M"))
             (status-val (format "%s@%s" (upcase verb) hhmm))
             (new-hdr (mxy-chatx-format-stamped-header
                       (plist-get span :header) status-val))
             (body-sha (secure-hash 'sha1 (or (plist-get span :body) "")))
             (hdr-beg (plist-get span :hdr-beg))
             (hdr-end (plist-get span :hdr-end)))
        (save-excursion
          (let ((mxy-chatx--suppress-after-change t))
            (goto-char hdr-beg)
            (delete-region hdr-beg hdr-end)
            (insert new-hdr)))
        (puthash status-val body-sha (mxy-chatx--ensure-hash-table))
        (dolist (ov (overlays-in hdr-beg (min (point-max) (1+ hdr-beg))))
          (when (and (overlayp ov) (overlay-get ov 'mxy-chatx-overlay))
            (overlay-put ov 'mxy-chatx-status-token status-val)
            (overlay-put ov 'mxy-chatx-baseline-sha body-sha)))
        (if mxy-chatx--overlay-hook-installed
            (let* ((min-stop (mxy-chatx--find-enclosing-scan-stop hdr-beg))
                   (scan (mxy-chatx--scan-spans-from hdr-beg min-stop nil)))
              (mxy-chatx--sync-region-overlays
               (plist-get scan :beg)
               (plist-get scan :end)
               (plist-get scan :spans)))
          (mxy-chatx--enable-buffer-overlays))))))

(defun mxy-chatx-prompt-insert (&optional gear)
  "Insert a <= 76-column @@PROMPT block at point with optional GEAR."
  (interactive)
  (let* ((eff-gear (or gear "HIGH"))
         (tpl (mxy-chatx--run-cli
               "tasks/bin/chatx_prompt.py"
               (list "--template" "--gear" eff-gear))))
    (unless (bolp) (insert "\n"))
    (let ((start (point)))
      (insert tpl "\n")
      (goto-char start)
      (forward-line 1))
    (mxy-chatx--enable-buffer-overlays)))

(defun mxy-chatx-prompt-stage (&optional focus-browser)
  "Stage the @@PROMPT span at point into Gemini composer; C-u focuses Chrome."
  (interactive "P")
  (let ((orig-line (line-number-at-pos (point) t)))
    (mxy-chatx--with-current-buffer-temp-file
     (lambda (tmp-file line-no)
       (mxy-chatx--run-cli
        "tasks/bin/chatx_prompt.py"
        (append (list "--buffer-file" tmp-file
                      "--line" (number-to-string line-no)
                      "--mode" "stage")
                (mxy-chatx--focus-args focus-browser)))))
    (mxy-chatx--stamp-span-at-line orig-line "STAGED")))

(defun mxy-chatx-prompt-send (&optional focus-browser)
  "Send the @@PROMPT span at point in Gemini; C-u focuses Chrome."
  (interactive "P")
  (let ((orig-line (line-number-at-pos (point) t)))
    (mxy-chatx--with-current-buffer-temp-file
     (lambda (tmp-file line-no)
       (mxy-chatx--run-cli
        "tasks/bin/chatx_prompt.py"
        (append (list "--buffer-file" tmp-file
                      "--line" (number-to-string line-no)
                      "--mode" "send")
                (mxy-chatx--focus-args focus-browser)))))
    (mxy-chatx--stamp-span-at-line orig-line "SENT")))

(defun mxy-chatx-exec-insert (&optional cwd)
  "Insert a <= 76-column human-only @@EXEC block at point."
  (interactive)
  (let ((tpl (mxy-chatx--run-cli
              "tasks/bin/chatx_exec.py"
              (list "--template" "--cwd" (or cwd ".")))))
    (unless (bolp) (insert "\n"))
    (let ((start (point)))
      (insert tpl "\n")
      (goto-char start)
      (forward-line 1))))

(defun mxy-chatx--buffer-has-exec-span-p ()
  "Return non-nil when current buffer contains at least one @@EXEC header."
  (save-excursion
    (goto-char (point-min))
    (re-search-forward "^@@EXEC\\b" nil t)))

(defun mxy-chatx-exec-stage (&optional focus-browser)
  "Run @@EXEC at point (or next queued [EXEC]) and stage output; C-u focuses Chrome."
  (interactive "P")
  (if (mxy-chatx--buffer-has-exec-span-p)
      (mxy-chatx--with-current-buffer-temp-file
       (lambda (tmp-file line-no)
         (mxy-chatx--run-cli
          "tasks/bin/chatx_exec.py"
          (append (list "--buffer-file" tmp-file
                        "--line" (number-to-string line-no)
                        "--mode" "stage")
                  (mxy-chatx--focus-args focus-browser)))))
    (mxy-chatx--run-cli
     "tasks/bin/chatx_exec.py"
     (append (list "--run" "next")
             (mxy-chatx--focus-args focus-browser)))))

(defun mxy-chatx-exec-send (&optional focus-browser)
  "Run @@EXEC at point (or next queued [EXEC]) and send output; C-u focuses Chrome."
  (interactive "P")
  (if (mxy-chatx--buffer-has-exec-span-p)
      (mxy-chatx--with-current-buffer-temp-file
       (lambda (tmp-file line-no)
         (mxy-chatx--run-cli
          "tasks/bin/chatx_exec.py"
          (append (list "--buffer-file" tmp-file
                        "--line" (number-to-string line-no)
                        "--mode" "send")
                  (mxy-chatx--focus-args focus-browser)))))
    (mxy-chatx--run-cli
     "tasks/bin/chatx_exec.py"
     (append (list "--send" "next")
             (mxy-chatx--focus-args focus-browser)))))

(defun mxy-chatx-prompt-handoff (&optional focus-browser)
  "Stage the ACOK Two-Step Clean-Room Handoff prompt in Gemini; C-u focuses Chrome."
  (interactive "P")
  (mxy-chatx--run-cli
   "tasks/bin/chatx_prompt.py"
   (append (list "--handoff" "--mode" "stage")
           (mxy-chatx--focus-args focus-browser))))

(defun mxy-chatx-open-latest-quarantine ()
  "Jump to the newest quarantine ERRORS.txt strictly inside PROJECTS_ROOT."
  (interactive)
  (let* ((err-path (string-trim
                    (mxy-chatx--run-cli "tasks/bin/chatx_prompt.py"
                                       (list "--latest-quarantine"))))
         (abs-root (file-name-as-directory (expand-file-name mxy-chatx-projects-root)))
         (abs-target (expand-file-name err-path)))
    (unless (string-prefix-p abs-root abs-target)
      (error "Quarantine path escaped PROJECTS_ROOT: %s" abs-target))
    (find-file abs-target)
    (goto-char (point-min))
    (message "Opened quarantine jump list: %s" abs-target)
    abs-target))

(defun mxy-chatx-switch-tab (&optional focus-browser selector)
  "Switch active Gemini Chrome tab silently; C-u raises Google Chrome window."
  (interactive "P")
  (let* ((sel (or selector
                  (let* ((raw (mxy-chatx--run-cli "tasks/bin/chatx_prompt.py"
                                                 (list "--list-tabs")))
                         (rows (cl-remove-if-not
                                (lambda (ln) (string-match "#[0-9]+" ln))
                                (split-string raw "\n" t)))
                         (choice (if rows
                                     (completing-read "Gemini tab: " rows nil nil)
                                   (read-string "Gemini tab (#N, id, or scope): "))))
                    (if (string-match "\\(#[0-9]+\\)" choice)
                        (match-string 1 choice)
                      (string-trim choice))))))
    (when (string-empty-p (or sel ""))
      (error "No Gemini tab selector provided"))
    (mxy-chatx--run-cli
     "tasks/bin/chatx_prompt.py"
     (append (list "--switch-tab" sel)
             (mxy-chatx--focus-args focus-browser)))))

(defvar mxy-chatx-prompt-map
  (let ((km (make-sparse-keymap)))
    (define-key km (kbd "n") #'mxy-chatx-prompt-insert)
    (define-key km (kbd "s") #'mxy-chatx-prompt-stage)
    (define-key km (kbd "g") #'mxy-chatx-prompt-send)
    (define-key km (kbd "p") #'mxy-chatx-exec-insert)
    (define-key km (kbd "e") #'mxy-chatx-exec-stage)
    (define-key km (kbd "x") #'mxy-chatx-exec-send)
    (define-key km (kbd "h") #'mxy-chatx-prompt-handoff)
    (define-key km (kbd "q") #'mxy-chatx-open-latest-quarantine)
    (define-key km (kbd "t") #'mxy-chatx-switch-tab)
    km)
  "Unbound sparse keymap for MetaClaw @@PROMPT, @@EXEC, quarantine, and tab commands.")

(provide 'mxy-chatx-prompt)
;;; mxy-chatx-prompt.el ends here
