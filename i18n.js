// اللغة (عربي/English) والوضع الليلي. الموقع مكتوب بالعربية، والإنجليزية تُطبَّق بترجمة النصوص بعد عرضها.
const SAFI = (() => {
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  let lang = get('safi_lang') === 'en' ? 'en' : 'ar';
  let theme = get('safi_theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

  const EN = {
    'صافي · قسّم مصاريف الطلعة': 'Safi · Split your outing expenses',
    'قسّم مصاريف الطلعة مع الربع برابط واحد': 'Split your outing expenses with your group, one link',
    'صافي': 'Safi',
    'قسّم مصاريف طلعتك بدون حسابات ولا خلافات': 'Split your outing expenses with no math and no arguments',
    'رابط واحد، بدون تطبيق ولا تسجيل': 'One link, no app, no sign-up', 'ابدأ الآن': 'Start now', 'الرئيسية': 'Home', '⇄ تبديل الدور': '⇄ Switch role', '✎ تغيير النوع': '✎ Change type', '→ رجوع': '← Back', 'طلعة جديدة': 'New trip', 'تبديل الدور (منظم / ربع)': 'Switch role (organizer / group)', 'تغيير نوع الطلعة': 'Change trip type', 'الطلعة الحالية تبقى محفوظة برابطها. ابدأ طلعة جديدة؟': 'The current trip stays saved at its link. Start a new trip?', 'أخرى': 'Other', 'اضغط على اسم لإضافته في الحسبة أو استبعاده، أو «الكل» لإضافة الجميع.': 'Tap a name to add or leave them out of the calculation, or “Everyone” to add all.', 'يُحسب على:': 'Counted for:', 'الكل': 'Everyone', 'اختر من يشارك في المصروف': 'Choose who shares this expense', 'لإضافة رقم ومض للشخص أو تعديله': 'to add or edit the person\'s Wamd number', 'لحذف الشخص': 'to remove the person', 'بياناتك ما تبقى عندنا': 'Your data doesn\'t stay with us', '🕒 تُحذف بيانات هذه الطلعة تلقائياً بعد 30 يوماً من آخر نشاط': '🕒 This trip\'s data is deleted automatically 30 days after its last activity', '🕒 بيانات الطلعة تُحذف تلقائياً بعد 30 يوماً من آخر نشاط': '🕒 Trip data is deleted automatically 30 days after the last activity', '🗑 احذف الطلعة الآن': '🗑 Delete this trip now', 'حذف الطلعة نهائياً مع كل أشخاصها ومصاريفها؟ لا يمكن التراجع.': 'Delete this trip permanently with all its people and expenses? This cannot be undone.',  'شارك موقعنا': 'Share our site', 'امسح الباركود لفتح صافي': 'Scan the QR code to open Safi', 'امسح الباركود للدخول للطلعة': 'Scan the QR code to join the trip', 'جهّز كل طلعاتك': 'Get all your trips ready', 'ما تحتاج تسجيل دخول': 'No sign-in needed', 'بضغطة زر، توصل للكل': 'One tap, reaches everyone',
    'رابط واحد لكل طلعة، بدون تسجيل وبدون تطبيق': 'One link per outing, no sign-up and no app',
    'رابط واحد بدون تسجيل': 'One link, no sign-up', 'تسوية بأقل عدد تحويلات': 'Settle with the fewest transfers', 'إرسال بالواتساب مع رقم ومض': 'Send on WhatsApp with the Wamd number', 'رابط واتس سريع': 'Quick WhatsApp link',
    'بدون تسجيل': 'No sign-up', 'تسوية بأقل تحويلات': 'Fewest transfers', 'واتساب وومض': 'WhatsApp & Wamd',
    'اختر نوع الطلعة': 'Choose the outing type',
    'كشتة': 'Kashta', 'شاليه': 'Chalet', 'جاخور': 'Jakhoor', 'سفر': 'Travel', 'رحلة بحرية': 'Sea trip', 'إيجار القارب': 'Boat rental', 'معدات صيد': 'Fishing gear',
    'مناسبة خاصة': 'Your event', 'تنظيم مناسبتك الخاصة': 'Organize your own event',
    'اسم المناسبة': 'Event name', 'مثال: حفل تخرج سارة': 'e.g. Sara’s graduation party', 'ابدأ': 'Start',
    'كيف تبي تسجّل هذي الطلعة؟': 'How do you want to record this outing?',
    'أنا المنظم: أسجّل كل شيء بنفسي': 'I’m the organizer: I record everything',
    'كأنك المحاسب: تضيف الأسماء والمصاريف وتطلع لك التسوية، بدون ما يدخل أحد.': 'Be the accountant: add the names and expenses and get the settlement, nobody else needs to join.',
    'الربع: كل واحد يدخل بنفسه': 'The group: everyone joins on their own',
    'ترسل الرابط للمجموعة، وكل واحد يكتب اسمه ورقمه ويضيف مصاريفه.': 'Send the link to the group; everyone enters their name and number and adds their expenses.',
    'المنظم': 'Organizer',
    '🔗 احفظ رابط طلعتك · يبقى 30 يوماً': '🔗 Save your trip link · valid 30 days', 'تم النسخ ✓ احتفظ به': 'Copied ✓ keep it', 'رابط طلعتي (صالح 30 يوماً)': 'My trip link (valid 30 days)',
    'أحد البنود مضاف مسبقاً': 'One of these items was already added',
    'كيف تبي تدير الطلعة؟': 'How do you want to run the trip?', 'أدير الحسبة بنفسي': 'I will run the split myself',
    'أضيف الأشخاص والمصاريف وأرسل التسوية': 'I add people and expenses, then send the settlement',
    'أنشر الرابط والكل يضيف': 'I share the link and everyone adds',
    'كل واحد يدخل من الرابط ويضيف مصاريفه': 'Everyone opens the link and adds their own expenses',
    '⚙ إدارة الطلعة': '⚙ Manage trip', 'شارك رابط الطلعة بالواتساب': 'Share the trip link on WhatsApp',
    '🔗 انسخ رابط الإدارة': '🔗 Copy admin link', 'تم النسخ ✓': 'Copied ✓',
    'أنا أنظّم الطلعة وأسجّل المصاريف': 'I organize the trip and log expenses',
    'أنا من المجموعة وأبي أضيف بياناتي': 'I am in the group and want to add my details',
    'أنت المحاسب: أضف الأشخاص ومصاريفهم، وتطلع لك التسوية كاملة.': 'You are the accountant: add the people and their expenses and get the full settlement.',
    'شارك رابط الطلعة بالواتساب': 'Share the trip link on WhatsApp', 'نسخ الرابط': 'Copy link', 'تم نسخ الرابط': 'Link copied',
    'ما أحد انضم بعد': 'Nobody has joined yet', 'لا أحد بعد، أضف الأسماء بالأسفل': 'No one yet, add names below',
    'اسمك': 'Your name', 'رقم ومض لاستلام التحويلات (اختياري)': 'Wamd number to receive transfers (optional)', 'انضم': 'Join',
    'الاسم (أو عدة أسماء مفصولة بفاصلة)': 'Name (or several names separated by commas)', 'أضف': 'Add',
    '☎ لإضافة رقم ومض لمن سيستلم تحويلاً، و× للحذف.': '☎ adds a Wamd number for someone receiving a transfer, × removes.',
    'أضف مصروف': 'Add expense', '✎ عدّل المصروف': 'Edit expense', 'اختر البند:': 'Choose the item:', '➕ أخرى': '➕ Other',
    'اكتب اسم البند': 'Type the item name', 'المبلغ بالدينار': 'Amount in KD', 'من دفع؟': 'Who paid?',
    'يُقسَّم المبلغ بالتساوي على كل الربع': 'The amount is split equally among everyone',
    'أضف المصروف': 'Add expense', 'احفظ التعديل': 'Save changes', 'إلغاء التعديل': 'Cancel editing',
    'أضف شخصين على الأقل من قسم الأشخاص.': 'Add at least two people from the People section.',
    'يلزم شخصان على الأقل في قسم الأشخاص لتبدؤوا بإضافة المصاريف.': 'At least two people are needed in the People section before you can add expenses.',
    'لا توجد مصاريف بعد': 'No expenses yet', 'التسوية': 'Settlement', 'الأشخاص': 'People', 'المصاريف': 'Expenses', 'الربع': 'Group', 'مكان التجمع': 'Meeting point', 'الكل صافي': 'All settled', 'الكل صافي 🎉': 'All settled 🎉',
    'أرسل المصاريف والتسوية بالواتساب': 'Send expenses and settlement on WhatsApp',
    'ومض:': 'Wamd:', 'رقم ومض': 'Wamd number', 'مثال: 99998888': 'e.g. 99998888', 'حفظ': 'Save', 'تم الحفظ ✓': 'Saved ✓',
    'تعديل': 'Edit', 'حذف': 'Delete', '(أنت)': '(you)',
    '📍 مكان التجمع': '📍 Meeting point', 'مكان التجمع:': 'Meeting point:', 'افتح الخريطة': 'Open the map', 'أرسل الموقع بالواتساب': 'Send the location on WhatsApp',
    'ألصق رابط الموقع من خرائط Google': 'Paste the location link from Google Maps', 'وصف المكان (اختياري)، مثال: عند البوابة الثانية': 'Place description (optional), e.g. at the second gate',
    'حفظ الموقع': 'Save location', 'استخدم موقعي الحالي': 'Use my current location', 'حذف الموقع': 'Remove location',
    'رابط الموقع غير صالح، الصق رابطاً من خرائط Google أو Apple أو Waze': 'Invalid location link, paste a link from Google, Apple or Waze Maps',
    'ألصق رابط الموقع أو اضغط «استخدم موقعي الحالي»': 'Paste the location link or tap “Use my current location”',
    'المتصفح لا يدعم تحديد الموقع، الصق الرابط بدلاً من ذلك': 'Your browser can’t get your location, paste the link instead',
    'تعذر تحديد موقعك، اسمح للموقع بالوصول للموقع الجغرافي أو الصق الرابط': 'Couldn’t get your location; allow location access or paste the link',
    'أضف مصاريفك هنا:': 'Add your expenses here:',
    'الطلعة غير موجودة.': 'Outing not found.', 'ابدأ طلعة جديدة': 'Start a new outing',
    'حذف هذا المصروف؟': 'Delete this expense?', 'رقم الهاتف لازم يكون 8 أرقام': 'The phone number must be 8 digits',
    'اختر البند أو اكتب اسمه': 'Choose the item or type its name', 'اكتب المبلغ': 'Enter the amount', 'اختر من دفع': 'Choose who paid',
    'الاسم مكرر، اكتب الاسم الثنائي (مثل: محمد أحمد)': 'Duplicate name, enter your two-part name (e.g. Mohammed Ahmed)',
    'لا يمكن حذف شخص دفع مصروفاً، احذف مصاريفه أولاً': 'You can’t remove someone who paid an expense; delete their expenses first',
    // البنود
    'حطب': 'Firewood', 'فحم': 'Charcoal', 'لحم': 'Meat', 'ماي': 'Water', 'قهوة وشاي': 'Coffee & tea', 'بنزين': 'Fuel', 'إيجار خيمة': 'Tent rental',
    'إيجار الشاليه': 'Chalet rental', 'أكل': 'Food', 'مشاوي': 'Grills', 'مشروبات': 'Drinks', 'تأمين': 'Deposit', 'دخول الجاخور': 'Jakhoor entry',
    'تذاكر': 'Tickets', 'فندق': 'Hotel', 'مواصلات': 'Transport', 'تأشيرة': 'Visa', 'تسوق': 'Shopping',
    'كيكة': 'Cake', 'هدية': 'Gift', 'ديكور': 'Decor', 'إيجار': 'Rental', 'هدايا': 'Gifts', 'تجهيزات': 'Supplies',
  };
  const R = [
    [/^الربع \((\d+)\)$/, 'Group ($1)'], [/^الأشخاص \((\d+)\)$/, 'People ($1)'],
    [/^المصاريف · المجموع (.+)$/, (m, a) => 'Expenses · Total ' + a],
    [/^(.+) دفع · على الجميع$/, (m, a) => a + ' paid · split among all'],
    [/^(.+) دفع · على (.+)$/, (m, a, b) => a + ' paid · split among ' + b],
    [/^(.+) دفع$/, (m, a) => a + ' paid'],
    [/^(.+) يحوّل (.+) إلى (.+)$/, (m, a, b, c) => a + ' pays ' + b + ' to ' + c],
    [/^(.+?) \(أنت\)$/, (m, a) => a + ' (you)'],
    [/^ستستلم (.+?)\. أضف رقم ومض ليحوّل لك الربع بسهولة:$/, (m, a) => 'You will receive ' + a + '. Add your Wamd number so the group can pay you easily:'],
    [/^أرسل لـ (.+) بالواتساب$/, (m, a) => 'Send to ' + a + ' on WhatsApp'],
    [/^(.+) · المنظم$/, (m, a) => tr(a) + ' · Organizer'],
    [/^تعذر إنشاء الطلعة: (.*)$/, (m, a) => 'Could not create the outing: ' + a],
    [/^حذف (.+) من الطلعة؟$/, (m, a) => 'Remove ' + a + ' from the outing?'],
    [/^رقم ومض لـ (.+) \(8 أرقام، اتركه فارغاً للحذف\):$/, (m, a) => 'Wamd number for ' + a + ' (8 digits, leave empty to remove):'],
    [/^الاسم مكرر: (.+)\nاكتب اسمك الثنائي \(مثل: محمد أحمد\) ليتميّز عن الذي دخل قبلك$/, (m, a) => 'Duplicate name: ' + a + '\nEnter your two-part name (e.g. Mohammed Ahmed) so you are distinguishable from the person who joined before you'],
    [/^السلام عليكم (.+)، حوّلت لك (.+) على ومض (\d+) \((.+)\)$/, (m, a, b, c, d) => 'Hi ' + a + ', I transferred ' + b + ' to you on Wamd ' + c + ' (' + d + ')'],
    [/^• (.+): (.+) \((.+) دفع، على (.+)\)$/, (m, a, b, c, d) => '• ' + tr(a) + ': ' + b + ' (' + c + ' paid, split among ' + d + ')'],
    [/^• (.+): (.+) \((.+) دفع، على الجميع\)$/, (m, a, b, c) => '• ' + tr(a) + ': ' + b + ' (' + c + ' paid, split among all)'],
    [/^• (.+) يحوّل (.+) إلى (.+?)( \(ومض: (\d+)\))?$/, (m, a, b, c, d, e) => '• ' + a + ' pays ' + b + ' to ' + c + (e ? ' (Wamd: ' + e + ')' : '')],
    [/^المصاريف:$/, 'Expenses:'], [/^المجموع: (.+)$/, (m, a) => 'Total: ' + a], [/^التسوية:$/, 'Settlement:'],
  ];
  function tr(s) {
    if (lang === 'ar' || !s) return s;
    const lead = s.match(/^\s*/)[0], tail = s.match(/\s*$/)[0], t = s.trim();
    if (!t) return s;
    let out = EN[t];
    if (out === undefined) for (const [re, rep] of R) { if (re.test(t)) { out = t.replace(re, rep); break; } }
    if (out === undefined) { // رمز تعبيري في البداية ثم نص
      const m = t.match(/^(\p{Extended_Pictographic}️?)\s+(.+)$/u);
      if (m && /[؀-ۿ]/.test(m[2])) out = m[1] + ' ' + tr(m[2]);
    }
    if (out === undefined) out = t;
    return lead + out.replace(/ د\.ك/g, ' KD').replace(/د\.ك/g, 'KD') + tail;
  }
  const trText = s => lang === 'ar' ? s : String(s).split('\n').map(tr).join('\n');

  const ATTRS = ['placeholder', 'title', 'alt', 'aria-label'];
  function walk(root) {
    if (root.nodeType === 3) { fix(root); return; }
    if (root.nodeType !== 1) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let n = w.currentNode;
    do {
      if (n.nodeType === 3) fix(n);
      else if (n.nodeType === 1 && !/^(SCRIPT|STYLE|INPUT|TEXTAREA)$/.test(n.tagName) || (n.tagName === 'INPUT' || n.tagName === 'TEXTAREA')) {
        for (const a of ATTRS) if (n.hasAttribute(a)) {
          const k = 'data-ar-' + a; if (!n.hasAttribute(k)) n.setAttribute(k, n.getAttribute(a));
          n.setAttribute(a, lang === 'en' ? tr(n.getAttribute(k)) : n.getAttribute(k));
        }
      }
    } while ((n = w.nextNode()));
  }
  function fix(node) {
    if (node.__ar === undefined) node.__ar = node.nodeValue;
    const v = lang === 'en' ? tr(node.__ar) : node.__ar;
    if (node.nodeValue !== v) node.nodeValue = v;
  }
  const obs = new MutationObserver(ms => { for (const m of ms) m.addedNodes.forEach(walk); });
  const natives = { alert: window.alert.bind(window), confirm: window.confirm.bind(window), prompt: window.prompt.bind(window) };
  window.alert = m => natives.alert(trText(m));
  window.confirm = m => natives.confirm(trText(m));
  window.prompt = (m, d) => natives.prompt(trText(m), d);

  function apply() {
    document.documentElement.lang = lang; document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';
    document.documentElement.dataset.theme = theme;
    document.title = lang === 'en' ? EN['صافي · قسّم مصاريف الطلعة'] : 'صافي · قسّم مصاريف الطلعة';
    const bl = document.getElementById('btnlang'), bt = document.getElementById('btntheme');
    if (bl) { bl.title = lang === 'en' ? 'العربية' : 'English'; }
    if (bt) { bt.title = theme === 'dark' ? (lang === 'en' ? 'Light mode' : 'الوضع النهاري') : (lang === 'en' ? 'Dark mode' : 'الوضع الليلي'); }
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = '#0a1128';
    walk(document.body);
  }
  function init() {
    apply(); obs.observe(document.body, { childList: true, subtree: true });
    const bl = document.getElementById('btnlang'), bt = document.getElementById('btntheme');
    if (bl) bl.onclick = () => { set('safi_lang', lang === 'en' ? 'ar' : 'en'); location.reload(); };
    if (bt) bt.onclick = () => { theme = theme === 'dark' ? 'light' : 'dark'; set('safi_theme', theme); apply(); };
  }
  return { tr, trText, init, get lang() { return lang; }, get theme() { return theme; } };
})();
