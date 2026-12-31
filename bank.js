  function cellText(v) {
    return String(v == null ? '' : v)
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/\u00a0/g, ' ')
      .trim();
  }
  function normKey(s) {
    return String(s == null ? '' : s).replace(/\s+/g, '').toLowerCase();
  }
  function keyOf(ans) {
    return [...ans].sort((a, b) => a - b).join(',');
  }
  function hashStr(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(36);
  }
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  }
  const JUDGE_YES = /^(对|正确|√|✓|是|t|true|y|yes)$/i;
  const JUDGE_NO  = /^(错|错误|×|✗|否|f|false|n|no)$/i;

  // 判断题判定：题型=2，或两个选项正好是"对/错""正确/错误"（顺序不限）
  function detectJudge(itemType, options) {
    if (itemType === 2) return true;
    if (options.length !== 2) return false;
    const a = options[0].trim();
    const b = options[1].trim();
    return (JUDGE_YES.test(a) && JUDGE_NO.test(b)) || (JUDGE_NO.test(a) && JUDGE_YES.test(b));
  }

  // 返回答案对应的选项下标数组；支持 1/2/3、A/B/C、12、A,B、A|B、123 等写法
  function parseRightAnswer(raw, isJudge, options) {
    const s = cellText(raw).replace(/\s+/g, ' ').trim();
    if (!s) return [];
    const tokens = s.split(/[|,，、;；\/\s]+/).filter(Boolean);
    if (!tokens.length) return [];

    if (isJudge) {
      const yesIdx = options.findIndex(o => JUDGE_YES.test(o.trim()));
      const noIdx = options.findIndex(o => JUDGE_NO.test(o.trim()));
      const out = [];
      tokens.forEach(tok => {
        const t = tok.replace(/[（）()]/g, '');
        let idx = -1;
        if (/^[12]$/.test(t)) idx = Number(t) - 1;
        else if (JUDGE_YES.test(t)) idx = yesIdx >= 0 ? yesIdx : 0;
        else if (JUDGE_NO.test(t)) idx = noIdx >= 0 ? noIdx : 1;
        else if (/^[A-Fa-f]$/.test(t)) idx = t.toUpperCase().charCodeAt(0) - 65;
        if (idx >= 0 && idx < options.length) out.push(idx);
      });
      return [...new Set(out)];
    }

    const out = [];
    tokens.forEach(tok => {
      const t = tok.replace(/[（）()【】\[\]]/g, '');
      if (/^[A-Fa-f]+$/.test(t)) {
        t.toUpperCase().split('').forEach(c => out.push(c.charCodeAt(0) - 65));
      } else if (/^[1-6]+$/.test(t)) {
        t.split('').forEach(c => out.push(Number(c) - 1));
      } else if (/^\d+$/.test(t)) {
        out.push(Number(t) - 1);
      }
    });
    return [...new Set(out.filter(n => Number.isInteger(n) && n >= 0 && n < options.length))];
  }

  /* ========================= 表格解析 ========================= */
  const OPTION_ALIASES = [
    ['option1', '选项1', '选项a', 'a选项'],
    ['option2', '选项2', '选项b', 'b选项'],
    ['option3', '选项3', '选项c', 'c选项'],
    ['option4', '选项4', '选项d', 'd选项'],
    ['option5', '选项5', '选项e', 'e选项'],
    ['option6', '选项6', '选项f', 'f选项']
  ];
  const HEADER_KEYS = ['itemtitle', '题干', '题目内容', '题目编号', 'code', '题号', '题型'];

  function col(map, names) {
    for (const n of names) {
      const k = normKey(n);
      if (map.has(k)) return map.get(k);
    }
    return -1;
  }
  function findTitleCol(map) {
    const idx = col(map, ['itemtitle', '题干', '题目内容', '题目', '试题', '题目描述']);
    if (idx >= 0) return idx;
    for (const [k, v] of map) {
      if (k.indexOf('题干') === 0 || k.indexOf('itemtitle') === 0) return v;
    }
    return -1;
  }
  function findHeader(rows) {
    const limit = Math.min(rows.length, 30);
    for (let i = 0; i < limit; i++) {
      const lower = (rows[i] || []).map(v => normKey(cellText(v)));
      const hit = lower.some(v => HEADER_KEYS.indexOf(v) >= 0 || v.indexOf('题干') === 0);
      if (hit) {
        const map = new Map();
        lower.forEach((v, j) => { if (v && !map.has(v)) map.set(v, j); });
        return { rowIndex: i, map };
      }
    }
    return null;
  }

  function parseWorkbook(wb) {
    const all = [];
    const seen = new Map(), issues = [], stems = new Map();
    const stats = { noTitle: 0, noOptions: 0, noAnswer: 0, duplicates: 0 };

    wb.SheetNames.forEach(sheetName => {
      const ws = wb.Sheets[sheetName];
      if (!ws) return;

      let rows;
      try {
        rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false });
      } catch (e) {
        console.warn('工作表读取失败：', sheetName, e);
        return;
      }
      if (!rows || !rows.length) return;

      const header = findHeader(rows);
      const start = header ? header.rowIndex + 1 : 0;
      const map = header ? header.map : null;
      const titleCol = map ? findTitleCol(map) : -1;

      for (let r = start; r < rows.length; r++) {
        let row = rows[r] || [];
        if (!row.some(cellText)) continue;
        if (!map && rows[0].length===13 && /^IP\d+$/i.test(rows[0][0])) row=['',...row];
        if (row[0]==='题目编号' && row[13]==='正确答案') continue;
        const loc=sheetName+' #'+(r+1);
        const warn=msg=>issues.push(loc+' '+msg);
        let title = '', options = [], rightRaw = '', itemType = 0;
        let code = '', ipcode = '', knowledge = '';

        if (map) {
          code = cellText(row[col(map, ['code', '题目编号', '题号', '编号'])]);
          ipcode = cellText(row[col(map, ['ipcode', '题库编号'])]);
          itemType = Number(cellText(row[col(map, ['itemtype', '题目类型', '题型', '类型'])])) || 0;
          knowledge = cellText(row[col(map, ['knowledgepoints', '知识点编号', '知识点', '考点'])]);
          rightRaw = cellText(row[col(map, ['rightanswer', '正确答案', '答案', '标准答案'])]);
          title = cellText(titleCol >= 0 ? row[titleCol] : '');

          const optCols = OPTION_ALIASES.map(alias => col(map, alias));
          if (optCols.some(i => i >= 0)) {
            options = optCols.map(i => (i >= 0 ? cellText(row[i]) : ''));
          } else {
            // 表头用 A/B/C/D 单字母表示选项列的情况
            options = ['a', 'b', 'c', 'd', 'e', 'f'].map(ch => {
              const i = col(map, [ch]);
              return i >= 0 ? cellText(row[i]) : '';
            });
          }
        } else {
          // 兼容无表头的老格式：D=题型、F=题干、H-M=选项、N=答案、O=知识点
          title = cellText(row[5]);
          itemType = Number(cellText(row[3])) || 0;
          ipcode = cellText(row[1]);
          for (let j = 7; j <= 12; j++) options.push(cellText(row[j]));
          rightRaw = cellText(row[13]);
          knowledge = cellText(row[14]);
        }

        // 去掉尾部空选项；中间空位保留，保证选项序号和答案序号始终对应
        while (options.length && !options[options.length - 1]) options.pop();

        if (!title) { warn("缺题干"); stats.noTitle++; continue; }
        if (/^(题干|itemtitle)$/i.test(title)) { stats.noTitle++; continue; }
        if (options.length < 2) { warn("选项不足"); stats.noOptions++; continue; }

        const judge = detectJudge(itemType, options);
        const right = parseRightAnswer(rightRaw, judge, options);
        if(options.includes('') || Number(row[6])>options.length) warn('空选项或选项数不符');
        if (!right.length || right.some(i=>!options[i]) || (/^[1-9|]+$/.test(rightRaw)&&[...rightRaw].some(c=>c!=='|'&&!options[+c-1]))) warn('答案异常');
        if ((itemType===1)!==(right.length>1)||judge!==(itemType===2)||judge&&options.length!==2) warn('题型冲突');
        if (!right.length) { stats.noAnswer++; continue; }

        // 用题干+选项的内容哈希做 id：Excel 增删行、改题号都不会让答题记录失效
        let id = 'q' + hashStr(title + '\u0001' + options.join('\u0002'));
        const signature=JSON.stringify([title,options]);
        if(stems.has(title) && stems.get(title).signature!==signature) warn('同题干不同选项 '+stems.get(title).loc);
        stems.set(title,{signature,loc});
        if(seen.has(id)&&seen.get(id).signature!==signature) id+='-'+hashStr(signature);
        const prev=seen.get(id);
        if(prev){
          warn('重复 '+prev.loc+(prev.key!==keyOf(right)?' 答案不一致':'')+(prev.itemType!==itemType?' 题型不同':''));
          prev.sources.push(sheetName);
          stats.duplicates++; continue;
        }
        const sources=[sheetName];
        seen.set(id,{signature,loc,key:keyOf(right),itemType,sources});

        all.push({
          id, sources,
          code,
          ipcode,
          itemType,
          isJudge: judge,
          isMultiple: !judge && (itemType === 1 || right.length > 1),
          title,
          options,
          right,
          rightKey: keyOf(right),
          knowledge,
          sheet: sheetName,
          loc: sheetName + ' 第 ' + (r + 1) + ' 行'
        });
      }
    });

    return { questions: all, stats, issues };
  }




