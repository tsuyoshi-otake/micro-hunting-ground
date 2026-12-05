'use strict';
/* ---------- 多言語化 ----------
   各キーに 7 言語を同じ順で並べる: ja, en, zh-Hans, zh-Hant, ko, es, pt-BR。
   {name} のような波かっこは差し込み。どの言語でも同じ差し込みを使う(tools/check-i18n.js で検査する)。 */
const LANGS = [
  { code: 'ja', hash: 'ja', name: '日本語' },
  { code: 'en', hash: 'en', name: 'English' },
  { code: 'zh-Hans', hash: 'zh-hans', name: '简体中文' },
  { code: 'zh-Hant', hash: 'zh-hant', name: '繁體中文' },
  { code: 'ko', hash: 'ko', name: '한국어' },
  { code: 'es', hash: 'es', name: 'Español' },
  { code: 'pt-BR', hash: 'pt-br', name: 'Português (Brasil)' },
];
/* 日本語のフォントは index.html で常に読み込む。ほかの言語は選ばれたときに足す */
const LATIN_FONTS = 'family=Newsreader:opsz,wght@6..72,600;6..72,800&family=IBM+Plex+Sans:wght@400;500;700';
const LANG_FONTS = {
  'en': LATIN_FONTS, 'es': LATIN_FONTS, 'pt-BR': LATIN_FONTS,
  'zh-Hans': 'family=Noto+Serif+SC:wght@600;800&family=Noto+Sans+SC:wght@400;500;700',
  'zh-Hant': 'family=Noto+Serif+TC:wght@600;800&family=Noto+Sans+TC:wght@400;500;700',
  'ko': 'family=Noto+Serif+KR:wght@600;800&family=Noto+Sans+KR:wght@400;500;700',
};

const STR = {
  /* タイトル */
  'title': ['ミクロの狩場', 'Micro Hunting Ground', '微观猎场', '微觀獵場', '마이크로 사냥터', 'Coto microscópico', 'Caçada microscópica'],
  'lead': [
    'コケのしずくの中で、微生物になって食べて育つ。小さいものは食べ、大きいものからは逃げる。育つと対物レンズが切り替わり、さっきまでの天敵が獲物になる。',
    'You are a microbe in a droplet of water on moss. Eat to grow: eat what is smaller, flee what is bigger. Each time you grow, the microscope switches to a lower-power lens, and the predators you fled become your prey.',
    '你是一个生活在苔藓水滴里的微生物，靠进食长大。吃掉比你小的，逃离比你大的。每长大一次，显微镜就换成更低倍的物镜，刚才还在追你的天敌就成了猎物。',
    '你是一個生活在苔蘚水滴裡的微生物，靠進食長大。吃掉比你小的，逃離比你大的。每長大一次，顯微鏡就換成更低倍的物鏡，剛才還在追你的天敵就成了獵物。',
    '이끼 위 물방울 속에서 미생물이 되어 먹고 자란다. 작은 것은 먹고, 큰 것에게서는 도망친다. 자랄 때마다 현미경의 대물렌즈가 바뀌고, 방금 전까지의 천적이 먹잇감이 된다.',
    'Eres un microorganismo en una gota de agua sobre el musgo. Come para crecer: come lo que sea más pequeño y huye de lo que sea más grande. Cada vez que creces, el microscopio cambia a un objetivo de menor aumento y los depredadores de los que huías se vuelven tu presa.',
    'Você é um micro-organismo numa gota d\'água sobre o musgo. Coma para crescer: coma o que for menor e fuja do que for maior. A cada crescimento, o microscópio troca para uma objetiva de menor aumento, e os predadores de quem você fugia viram suas presas.'],
  'pick': ['生き物を選んではじめる', 'Choose a creature to start', '选择一种生物开始', '選擇一種生物開始', '생물을 골라 시작하기', 'Elige un ser para empezar', 'Escolha um ser para começar'],
  'trait.tardi': ['爪でコケをつかんで歩くので、コケの上は速い。水の中は泳ぎが苦手。体力が多い。', 'Its claws grip the moss, so it is fast on moss but a poor swimmer in open water. Plenty of health.', '用爪抓住苔藓行走，在苔藓上很快，但不擅长在水中游泳。体力多。', '用爪抓住苔蘚行走，在苔蘚上很快，但不擅長在水中游泳。體力多。', '발톱으로 이끼를 붙잡고 걸어서 이끼 위에서는 빠르지만, 물속에서는 헤엄이 서툴다. 체력이 많다.', 'Sus garras se agarran al musgo: es rápido sobre él, pero nada con torpeza en aguas abiertas. Mucha salud.', 'As garras agarram o musgo: é rápido sobre ele, mas nada com dificuldade em águas abertas. Muita vida.'],
  'trait.roti': ['繊毛の冠で、遠くの緑藻まで吸い寄せる。旋回が速い。', 'Its crown of cilia draws in algae from farther away. Turns quickly.', '头部的纤毛冠能把更远的绿藻吸过来。转向快。', '頭部的纖毛冠能把更遠的綠藻吸過來。轉向快。', '섬모 관으로 먼 녹조류까지 빨아들인다. 방향 전환이 빠르다.', 'Su corona de cilios atrae algas desde más lejos. Gira rápido.', 'A coroa de cílios atrai algas de mais longe. Vira rápido.'],
  'trait.para': ['全身の繊毛で速く泳ぐ。そのかわり体力が少ない。', 'Cilia all over make it fast, but it has little health.', '全身纤毛，游得快。但体力少。', '全身纖毛，游得快。但體力少。', '온몸의 섬모로 빠르게 헤엄친다. 대신 체력이 적다.', 'Sus cilios lo hacen rápido, pero tiene poca salud.', 'Os cílios o deixam rápido, mas tem pouca vida.'],
  'trait.didi': ['泳ぎが速く、獲物を吸うのも速い。ゾウリムシ狩りの名手。', 'Swims fast and drains prey quickly. A born Paramecium hunter.', '游得快，吸食猎物也快。捕猎草履虫的高手。', '游得快，吸食獵物也快。捕獵草履蟲的高手。', '빠르게 헤엄치고 먹이도 빨리 빨아 먹는다. 짚신벌레 사냥의 명수.', 'Nada rápido y vacía a sus presas enseguida. Experto cazador de paramecios.', 'Nada rápido e esvazia as presas logo. Mestre em caçar paramécios.'],
  'trait.amoeba': ['体のどこで触れても獲物を包みこむ雑食。遅いが体力が多く、毒が効かない。', 'An omnivore that engulfs prey with any part of its body. Slow, but tough and immune to poison.', '用身体任何部位碰到猎物都能包住吃掉的杂食者。行动慢，但体力多，不怕毒。', '用身體任何部位碰到獵物都能包住吃掉的雜食者。行動慢，但體力多，不怕毒。', '몸 어디로 닿아도 먹이를 감싸는 잡식. 느리지만 체력이 많고 독이 듣지 않는다.', 'Omnívoro que engulle presas con cualquier parte del cuerpo. Lento, pero resistente e inmune al veneno.', 'Onívoro que engloba presas com qualquer parte do corpo. Lento, mas resistente e imune a veneno.'],
  'key.move': ['マウス / タッチ', 'Mouse / Touch', '鼠标 / 触摸', '滑鼠 / 觸控', '마우스 / 터치', 'Ratón / Táctil', 'Mouse / Toque'],
  'key.move.d': ['ポインタの方向へ泳ぐ(WASD・矢印キーでも可)', 'Swim toward the pointer (WASD or arrow keys also work)', '朝指针方向游动(也可用 WASD 或方向键)', '朝指標方向游動(也可用 WASD 或方向鍵)', '포인터 방향으로 헤엄친다(WASD·방향키도 가능)', 'Nada hacia el puntero (también WASD o flechas)', 'Nade em direção ao ponteiro (WASD ou setas também funcionam)'],
  'key.call.d': ['求愛コール。相手に触れると世代交代し、DNAでパーツを付け替える', 'Mating call. Touch your partner to start a new generation and swap parts with DNA', '求偶呼唤。碰到对方就会传代，可以用 DNA 更换部件', '求偶呼喚。碰到對方就會傳代，可以用 DNA 更換部件', '구애 신호. 상대와 닿으면 세대가 바뀌고, DNA로 부품을 바꿔 단다', 'Llamada de apareamiento. Al tocar a tu pareja nace una nueva generación y cambias partes con ADN', 'Chamado de acasalamento. Ao tocar o parceiro nasce uma nova geração e você troca partes com DNA'],
  'key.dash': ['クリック / Shift', 'Click / Shift', '点击 / Shift', '點擊 / Shift', '클릭 / Shift', 'Clic / Shift', 'Clique / Shift'],
  'key.dash.d': ['ジェット噴射(ジェット装着時)', 'Jet burst (with a Jet equipped)', '喷射冲刺(装备喷射时)', '噴射衝刺(裝備噴射時)', '제트 분사(제트 장착 시)', 'Impulso a chorro (con el Chorro equipado)', 'Impulso a jato (com o Jato equipado)'],
  'key.hover': ['カーソルを重ねる', 'Hover', '悬停光标', '游標停留', '커서 올리기', 'Pasar el cursor', 'Passar o cursor'],
  'key.hover.d': ['相手の大きさ・食性・パーツを読む', 'Read a creature\'s size, diet and parts', '查看对方的大小、食性和部件', '查看對方的大小、食性和部件', '상대의 크기·식성·부품을 확인한다', 'Consulta el tamaño, la dieta y las partes de otro ser', 'Veja o tamanho, a dieta e as partes de outro ser'],
  'lang': ['言語', 'Language', '语言', '語言', '언어', 'Idioma', 'Idioma'],
  'lang.auto': ['自動({name})', 'Auto ({name})', '自动({name})', '自動({name})', '자동({name})', 'Automático ({name})', 'Automático ({name})'],

  /* 画面上の表示 */
  'canvas': ['顕微鏡の視野。微生物を操作して獲物を狩る', 'Microscope view. Steer a microbe and hunt prey', '显微镜视野。操控微生物捕猎', '顯微鏡視野。操控微生物捕獵', '현미경 시야. 미생물을 조종해 먹이를 사냥한다', 'Vista del microscopio. Guía a un microorganismo y caza presas', 'Visão do microscópio. Guie um micro-organismo e cace presas'],
  'hud.specimen': ['標本', 'Specimen', '标本', '標本', '표본', 'Muestra', 'Amostra'],
  'hud.gen': ['第{n}世代', 'Generation {n}', '第{n}代', '第{n}代', '{n}세대', 'Generación {n}', 'Geração {n}'],
  'hud.hp': ['体力', 'Health', '体力', '體力', '체력', 'Salud', 'Vida'],
  'hud.lens': ['対物レンズ', 'Objective', '物镜', '物鏡', '대물렌즈', 'Objetivo', 'Objetiva'],
  'hud.gauge': ['進化ゲージ', 'Evolution', '进化进度', '進化進度', '진화 게이지', 'Evolución', 'Evolução'],
  'dna': ['DNA', 'DNA', 'DNA', 'DNA', 'DNA', 'ADN', 'DNA'],
  'hud.dna.title': ['未使用 / これまでに得たDNA', 'Unspent / total DNA earned', '未使用 / 累计获得的 DNA', '未使用 / 累計獲得的 DNA', '미사용 / 지금까지 얻은 DNA', 'Sin gastar / ADN total obtenido', 'Não gasto / DNA total obtido'],
  'hud.diet.title': ['緑=植物 / 茶=動物', 'Green = plants / Brown = animals', '绿 = 植物 / 棕 = 动物', '綠 = 植物 / 棕 = 動物', '초록 = 식물 / 갈색 = 동물', 'Verde = plantas / Marrón = animales', 'Verde = plantas / Marrom = animais'],
  'btn.sound.on': ['音 ON', 'Sound on', '声音 开', '聲音 開', '소리 켬', 'Sonido sí', 'Som ligado'],
  'btn.sound.off': ['音 OFF', 'Sound off', '声音 关', '聲音 關', '소리 끔', 'Sonido no', 'Som desligado'],
  'btn.pause': ['一時停止', 'Pause', '暂停', '暫停', '일시정지', 'Pausa', 'Pausar'],
  'btn.call': ['求愛コール', 'Mating call', '求偶呼唤', '求偶呼喚', '구애 신호', 'Llamar pareja', 'Chamar parceiro'],
  'kbd.click': ['クリック', 'Click', '点击', '點擊', '클릭', 'Clic', 'Clique'],

  /* 世代交代のエディタ */
  'ed.cap': ['世代交代', 'New generation', '传代', '傳代', '세대 교체', 'Nueva generación', 'Nova geração'],
  'ed.h': ['次の世代を設計する', 'Design the next generation', '设计下一代', '設計下一代', '다음 세대를 설계한다', 'Diseña la siguiente generación', 'Projete a próxima geração'],
  'ed.left': ['残りDNA', 'DNA left', '剩余 DNA', '剩餘 DNA', '남은 DNA', 'ADN restante', 'DNA restante'],
  'ed.speed': ['スピード {n}/{max}', 'Speed {n}/{max}', '速度 {n}/{max}', '速度 {n}/{max}', '속도 {n}/{max}', 'Velocidad {n}/{max}', 'Velocidade {n}/{max}'],
  'ed.done': ['孵化する', 'Hatch', '孵化', '孵化', '부화하기', 'Eclosionar', 'Eclodir'],
  'ed.short': ['DNAが足りない', 'Not enough DNA', 'DNA 不足', 'DNA 不足', 'DNA 부족', 'ADN insuficiente', 'DNA insuficiente'],
  'ed.locked': ['未発見', 'Not found yet', '未发现', '未發現', '미발견', 'Sin descubrir', 'Não descoberto'],
  'ed.cost': ['DNA {n}', 'DNA {n}', 'DNA {n}', 'DNA {n}', 'DNA {n}', 'ADN {n}', 'DNA {n}'],
  'ed.choose': ['{name}を選ぶ', 'Choose {name}', '选择{name}', '選擇{name}', '{name} 선택', 'Elegir: {name}', 'Escolher: {name}'],
  'ed.dec': ['{name}を減らす', 'One less {name}', '减少{name}', '減少{name}', '{name} 줄이기', 'Quitar uno: {name}', 'Remover um: {name}'],
  'ed.inc': ['{name}を増やす', 'One more {name}', '增加{name}', '增加{name}', '{name} 늘리기', 'Añadir uno: {name}', 'Adicionar um: {name}'],
  'grp.mouth': ['口(必須)', 'Mouth (required)', '口器(必需)', '口器(必需)', '입(필수)', 'Boca (obligatoria)', 'Boca (obrigatória)'],
  'grp.weapon': ['武器', 'Weapons', '武器', '武器', '무기', 'Armas', 'Armas'],
  'grp.move': ['移動(スピード合計の上限は{max})', 'Movement (total speed up to {max})', '移动(速度合计上限为 {max})', '移動(速度合計上限為 {max})', '이동(속도 합계 최대 {max})', 'Movimiento (velocidad total máx. {max})', 'Movimento (velocidade total máx. {max})'],
  'grp.eye': ['目', 'Eyes', '眼睛', '眼睛', '눈', 'Ojos', 'Olhos'],

  /* パーツ */
  'part.stylet': ['吻針', 'Stylet', '口针', '口針', '구침', 'Estilete', 'Estilete'],
  'part.stylet.d': ['肉食。生きた獲物に突き刺して中身を吸う。漂う内容物は食べられない。', 'Carnivore. Pierce live prey and suck out its insides. Cannot eat drifting remains.', '肉食。刺入活猎物吸食内容物。无法吃漂浮的残渣。', '肉食。刺入活獵物吸食內容物。無法吃漂浮的殘渣。', '육식. 살아 있는 먹이를 찔러 속을 빨아 먹는다. 떠다니는 잔해는 먹지 못한다.', 'Carnívoro. Atraviesa presas vivas y sorbe su interior. No puede comer restos a la deriva.', 'Carnívoro. Perfura presas vivas e suga o interior. Não come restos à deriva.'],
  'part.filter': ['ろ過口', 'Filter mouth', '滤食口', '濾食口', '여과 입', 'Boca filtradora', 'Boca filtradora'],
  'part.filter.d': ['草食。前方の緑藻を吸い寄せて食べる。攻撃力はない。', 'Herbivore. Draws in the green algae ahead of it and eats them. No attack power.', '草食。把前方的绿藻吸过来吃掉。没有攻击力。', '草食。把前方的綠藻吸過來吃掉。沒有攻擊力。', '초식. 앞쪽의 녹조류를 빨아들여 먹는다. 공격력은 없다.', 'Herbívoro. Atrae y come las algas verdes que tiene delante. Sin poder de ataque.', 'Herbívoro. Atrai e come as algas verdes à frente. Sem poder de ataque.'],
  'part.pump': ['咽頭ポンプ', 'Pharyngeal pump', '咽泵', '咽泵', '인두 펌프', 'Bomba faríngea', 'Bomba faríngea'],
  'part.pump.d': ['雑食。獲物も緑藻も、漂う内容物も吸える。', 'Omnivore. Sucks up prey, green algae and drifting remains alike.', '杂食。猎物、绿藻和漂浮的残渣都能吸食。', '雜食。獵物、綠藻和漂浮的殘渣都能吸食。', '잡식. 먹이도 녹조류도 떠다니는 잔해도 빨아 먹는다.', 'Omnívoro. Sorbe presas, algas verdes y restos a la deriva.', 'Onívoro. Suga presas, algas verdes e restos à deriva.'],
  'part.spike': ['スパイク', 'Spike', '尖刺', '尖刺', '가시', 'Púa', 'Espinho'],
  'part.spike.d': ['触れた相手を傷つける。1本目は尻、2本目からは左右。', 'Hurts anything that touches it. The first goes on the rear, the next ones on the sides.', '伤害碰到它的对手。第一根装在尾部，之后装在左右两侧。', '傷害碰到它的對手。第一根裝在尾部，之後裝在左右兩側。', '닿은 상대에게 상처를 입힌다. 첫 번째는 꼬리, 두 번째부터는 좌우에 붙는다.', 'Hiere a quien la toque. La primera va atrás; las siguientes, a los lados.', 'Fere quem encostar. O primeiro vai na traseira; os seguintes, nas laterais.'],
  'part.poison': ['ポイズン', 'Poison', '毒素', '毒素', '독', 'Veneno', 'Veneno'],
  'part.poison.d': ['敵が近づくと毒の霧を吐く。大型は怯むだけ。2つで霧が広がり威力も上がる。', 'Releases a poison cloud when an enemy comes close. Large ones only flinch. Two make the cloud wider and stronger.', '敌人靠近时喷出毒雾。大型对手只会退缩。装两个毒雾范围更大、威力更强。', '敵人靠近時噴出毒霧。大型對手只會退縮。裝兩個毒霧範圍更大、威力更強。', '적이 다가오면 독 안개를 내뿜는다. 큰 상대는 움찔할 뿐이다. 2개면 안개가 넓어지고 위력도 오른다.', 'Suelta una nube tóxica cuando se acerca un enemigo. Los grandes solo se asustan. Con dos, la nube es más amplia y fuerte.', 'Solta uma nuvem tóxica quando um inimigo se aproxima. Os grandes só recuam. Com dois, a nuvem fica maior e mais forte.'],
  'part.electric': ['エレクトリック', 'Electric', '电击', '電擊', '전기', 'Eléctrico', 'Elétrico'],
  'part.electric.d': ['近くの相手を傷つけて痺れさせる。再充填は1個で長く、2個で短く、3個でほぼゼロ。', 'Hurts and stuns anything nearby. Recharge is long with one, short with two and almost instant with three.', '伤害并麻痹附近的对手。装一个充能慢，两个较快，三个几乎无需等待。', '傷害並麻痺附近的對手。裝一個充能慢，兩個較快，三個幾乎無需等待。', '근처의 상대를 다치게 하고 마비시킨다. 재충전은 1개면 길고, 2개면 짧고, 3개면 거의 없다.', 'Hiere y paraliza a quien esté cerca. Recarga larga con uno, corta con dos y casi inmediata con tres.', 'Fere e paralisa quem estiver perto. Recarga longa com um, curta com dois e quase imediata com três.'],
  'part.flagella': ['フラジェラ', 'Flagellum', '鞭毛', '鞭毛', '편모', 'Flagelo', 'Flagelo'],
  'part.flagella.d': ['スピード+1。', 'Speed +1.', '速度 +1。', '速度 +1。', '속도 +1.', 'Velocidad +1.', 'Velocidade +1.'],
  'part.cilia': ['シリア', 'Cilia', '纤毛', '纖毛', '섬모', 'Cilios', 'Cílios'],
  'part.cilia.d': ['スピード+1、すばやく旋回できる。1つで十分。', 'Speed +1 and quick turns. One is enough.', '速度 +1，转向灵活。一个就够了。', '速度 +1，轉向靈活。一個就夠了。', '속도 +1, 빠르게 방향을 튼다. 1개면 충분하다.', 'Velocidad +1 y giros rápidos. Con uno basta.', 'Velocidade +1 e curvas rápidas. Um basta.'],
  'part.jet': ['ジェット', 'Jet', '喷射', '噴射', '제트', 'Chorro', 'Jato'],
  'part.jet.d': ['スピード+2。クリックで噴射して一気に進む。', 'Speed +2. Click to burst forward.', '速度 +2。点击即可喷射冲刺。', '速度 +2。點擊即可噴射衝刺。', '속도 +2. 클릭하면 분사해 단숨에 나아간다.', 'Velocidad +2. Haz clic para impulsarte.', 'Velocidade +2. Clique para disparar à frente.'],
  'part.eye': ['眼点', 'Eyespot', '眼点', '眼點', '안점', 'Mancha ocular', 'Mancha ocular'],
  'part.eye.d': ['視力。外すと視野が狭くなる。', 'Sight. Remove it and your field of view narrows.', '视力。拆掉后视野会变窄。', '視力。拆掉後視野會變窄。', '시력. 떼면 시야가 좁아진다.', 'Visión. Sin ella, tu campo visual se reduce.', 'Visão. Sem ela, seu campo de visão diminui.'],

  /* 生き物 */
  'sp.tardi': ['クマムシ', 'Tardigrade', '水熊虫', '水熊蟲', '물곰', 'Tardígrado', 'Tardígrado'],
  'sp.para': ['ゾウリムシ', 'Paramecium', '草履虫', '草履蟲', '짚신벌레', 'Paramecio', 'Paramécio'],
  'sp.rotiS': ['ウサギワムシ', 'Small rotifer', '小轮虫', '小輪蟲', '작은 윤충', 'Rotífero pequeño', 'Rotífero pequeno'],
  'sp.didi': ['ディディニウム', 'Didinium', '栉毛虫', '櫛毛蟲', '디디니움', 'Didinium', 'Didinium'],
  'sp.gastro': ['イタチムシ', 'Gastrotrich', '腹毛虫', '腹毛蟲', '복모충', 'Gastrotrico', 'Gastrótrico'],
  'sp.roti': ['ツボワムシ', 'Rotifer', '臂尾轮虫', '臂尾輪蟲', '윤충', 'Rotífero', 'Rotífero'],
  'sp.nema': ['センチュウ', 'Nematode', '线虫', '線蟲', '선충', 'Nematodo', 'Nematoide'],
  'sp.amoeba': ['アメーバ', 'Amoeba', '变形虫', '變形蟲', '아메바', 'Ameba', 'Ameba'],
  'sp.stentor': ['ラッパムシ', 'Stentor', '喇叭虫', '喇叭蟲', '나팔벌레', 'Stentor', 'Stentor'],
  'sp.cope': ['ケンミジンコ', 'Copepod', '剑水蚤', '劍水蚤', '검물벼룩', 'Copépodo', 'Copépode'],
  'sp.daph': ['ミジンコ', 'Water flea', '水蚤', '水蚤', '물벼룩', 'Pulga de agua', 'Pulga-d\'água'],
  'sp.milne': ['オニクマムシ', 'Milnesium', '肉食水熊虫', '肉食水熊蟲', '육식 물곰', 'Milnesium', 'Milnesium'],
  'cls.0': ['小', 'Small', '小', '小', '소형', 'Pequeño', 'Pequeno'],
  'cls.1': ['中', 'Medium', '中', '中', '중형', 'Mediano', 'Médio'],
  'cls.2': ['大', 'Large', '大', '大', '대형', 'Grande', 'Grande'],
  'cls.3': ['特大', 'Huge', '特大', '特大', '초대형', 'Enorme', 'Enorme'],
  'diet.herb': ['草食', 'Herbivore', '草食', '草食', '초식', 'Herbívoro', 'Herbívoro'],
  'diet.carn': ['肉食', 'Carnivore', '肉食', '肉食', '육식', 'Carnívoro', 'Carnívoro'],
  'diet.omni': ['雑食', 'Omnivore', '杂食', '雜食', '잡식', 'Omnívoro', 'Onívoro'],

  /* カーソルを重ねたときの説明 */
  'tip.kind': ['{cls}・{diet}', '{cls} · {diet}', '{cls} · {diet}', '{cls} · {diet}', '{cls} · {diet}', '{cls} · {diet}', '{cls} · {diet}'],
  'tip.parts': ['パーツ: {list}', 'Parts: {list}', '部件：{list}', '部件：{list}', '부품: {list}', 'Partes: {list}', 'Partes: {list}'],
  'tip.sep': ['・', ', ', '、', '、', ', ', ', ', ', '],
  'tip.none': ['なし', 'none', '无', '無', '없음', 'ninguna', 'nenhuma'],
  'tip.huge.herb': ['襲ってはこない。大きすぎて吸えない', 'Won\'t attack. Too big to feed on', '不会攻击你。太大了吸不动', '不會攻擊你。太大了吸不動', '공격하지 않는다. 너무 커서 빨아 먹을 수 없다', 'No ataca. Demasiado grande para sorberlo', 'Não ataca. Grande demais para sugar'],
  'tip.huge.carn': ['近づくと一口で食べられる', 'Get close and it swallows you in one gulp', '靠近会被一口吞掉', '靠近會被一口吞掉', '다가가면 한입에 먹힌다', 'Si te acercas, te traga de un bocado', 'Se chegar perto, ele te engole de uma vez'],
  'tip.big.herb': ['大きすぎて吸えない', 'Too big to feed on', '太大了吸不动', '太大了吸不動', '너무 커서 빨아 먹을 수 없다', 'Demasiado grande para sorberlo', 'Grande demais para sugar'],
  'tip.big.carn': ['追ってくる。噛まれると体力の半分を失う', 'It will chase you. A bite takes half your health', '会追过来。被咬一口会失去一半体力', '會追過來。被咬一口會失去一半體力', '쫓아온다. 물리면 체력의 절반을 잃는다', 'Te perseguirá. Un mordisco te quita la mitad de la salud', 'Vai te perseguir. Uma mordida tira metade da sua vida'],
  'tip.lurk': ['追ってこないが、体に触れると包みこまれる', 'Won\'t chase you, but touching its body gets you engulfed', '不会追来，但碰到它的身体就会被包住', '不會追來，但碰到牠的身體就會被包住', '쫓아오지 않지만, 몸에 닿으면 감싸인다', 'No te persigue, pero si tocas su cuerpo te engulle', 'Não persegue, mas se você tocar o corpo dela, será englobado'],
  'tip.small.meat': ['ひと刺しで吸い尽くせる', 'One stab drains it', '一刺就能吸干', '一刺就能吸乾', '한 번 찌르면 다 빨아 먹을 수 있다', 'Un pinchazo basta para vaciarlo', 'Uma picada basta para esvaziá-lo'],
  'tip.mid.meat': ['刺して吸える。スパイクの向きに注意', 'You can pierce and feed. Watch which way its spikes face', '可以刺入吸食。注意尖刺的朝向', '可以刺入吸食。注意尖刺的朝向', '찔러서 빨아 먹을 수 있다. 가시 방향에 주의', 'Puedes atravesarlo y sorber. Cuidado con hacia dónde apuntan sus púas', 'Dá para perfurar e sugar. Cuidado com a direção dos espinhos'],
  'tip.harmless': ['害はない', 'Harmless', '无害', '無害', '해롭지 않다', 'Inofensivo', 'Inofensivo'],
  'tip.rival': ['同じ大きさのライバル', 'A rival your size', '同等大小的对手', '同等大小的對手', '같은 크기의 라이벌', 'Un rival de tu tamaño', 'Um rival do seu tamanho'],

  /* お知らせ */
  'toast.start.carn': ['肉食の{name}', '{name} (carnivore)', '肉食{name}', '肉食{name}', '육식 {name}', '{name} (carnívoro)', '{name} (carnívoro)'],
  'toast.start.carn.d': ['自分より小さい相手に口先を当てると、突き刺して吸う', 'Touch anything smaller than you with your mouth to pierce it and feed', '用口器碰到比你小的对手，就会刺入吸食', '用口器碰到比你小的對手，就會刺入吸食', '나보다 작은 상대에게 입 끝을 대면 찔러서 빨아 먹는다', 'Toca con la boca a cualquier ser más pequeño para atravesarlo y sorberlo', 'Encoste a boca em qualquer ser menor para perfurá-lo e sugá-lo'],
  'toast.start.herb': ['草食の{name}', '{name} (herbivore)', '草食{name}', '草食{name}', '초식 {name}', '{name} (herbívoro)', '{name} (herbívoro)'],
  'toast.start.herb.d': ['緑藻に口を向けると吸い寄せて食べる。大きい相手からは逃げる', 'Point your mouth at green algae to draw them in. Flee from anything bigger', '把口对准绿藻就能吸过来吃掉。遇到大的就逃', '把口對準綠藻就能吸過來吃掉。遇到大的就逃', '녹조류에 입을 향하면 빨아들여 먹는다. 큰 상대에게서는 도망친다', 'Apunta la boca a las algas verdes para atraerlas. Huye de todo lo que sea más grande', 'Aponte a boca para as algas verdes para atraí-las. Fuja de tudo o que for maior'],
  'toast.start.omni': ['雑食の{name}', '{name} (omnivore)', '杂食{name}', '雜食{name}', '잡식 {name}', '{name} (omnívoro)', '{name} (onívoro)'],
  'toast.start.omni.d': ['獲物にも緑藻にも口を当てれば吸いこむ。漂う内容物も食べられる', 'Touch prey or green algae with your mouth to take it in. Drifting remains are food too', '用口器碰到猎物或绿藻就能吸进去。漂浮的残渣也能吃', '用口器碰到獵物或綠藻就能吸進去。漂浮的殘渣也能吃', '먹이든 녹조류든 입을 대면 빨아들인다. 떠다니는 잔해도 먹을 수 있다', 'Toca presas o algas verdes con la boca para absorberlas. Los restos a la deriva también son comida', 'Encoste a boca em presas ou algas verdes para absorvê-las. Restos à deriva também são comida'],
  'toast.grow': ['成長した', 'You grew', '长大了', '長大了', '성장했다', 'Has crecido', 'Você cresceu'],
  'toast.grow.d': ['対物レンズを {lens} に切り替え。まわりの大きさが変わる', 'Switching to the {lens} objective. Everything around you changes size', '物镜切换为 {lens}。周围的大小都变了', '物鏡切換為 {lens}。周圍的大小都變了', '대물렌즈를 {lens}로 바꾼다. 주변의 크기가 달라진다', 'Cambio al objetivo {lens}. Todo a tu alrededor cambia de tamaño', 'Troca para a objetiva {lens}. Tudo ao redor muda de tamanho'],
  'toast.eaten': ['食べられた', 'Eaten', '被吃掉了', '被吃掉了', '먹혔다', 'Te han devorado', 'Você foi devorado'],
  'toast.eaten.d': ['すぐに次の個体が生まれる。失うものはない', 'A new individual takes your place. Nothing is lost', '新的个体马上诞生。不会失去任何东西', '新的個體馬上誕生。不會失去任何東西', '곧 새 개체가 태어난다. 잃는 것은 없다', 'Enseguida nace un nuevo individuo. No pierdes nada', 'Logo nasce um novo indivíduo. Nada é perdido'],
  'toast.chase': ['見つかった', 'Spotted', '被发现了', '被發現了', '들켰다', 'Te han visto', 'Você foi visto'],
  'toast.chase.d': ['自分より大きい肉食は追ってくる。噛まれると体力の半分を失う', 'Carnivores bigger than you give chase. A bite takes half your health', '比你大的肉食者会追过来。被咬一口会失去一半体力', '比你大的肉食者會追過來。被咬一口會失去一半體力', '나보다 큰 육식 생물은 쫓아온다. 물리면 체력의 절반을 잃는다', 'Los carnívoros más grandes que tú te persiguen. Un mordisco te quita la mitad de la salud', 'Carnívoros maiores que você vão te perseguir. Uma mordida tira metade da sua vida'],
  'toast.moss.d': ['コケの上では動きが鈍る。体が大きい相手ほど葉に絡まって遅くなる', 'You move slower on moss. The bigger a creature is, the more the leaves tangle and slow it', '在苔藓上行动会变慢。体型越大，越容易被叶片缠住', '在苔蘚上行動會變慢。體型越大，越容易被葉片纏住', '이끼 위에서는 움직임이 둔해진다. 몸이 클수록 잎에 엉켜 더 느려진다', 'En el musgo te mueves más despacio. Cuanto más grande es un ser, más lo frenan las hojas', 'No musgo você fica mais lento. Quanto maior o ser, mais as folhas o prendem'],
  'toast.moss.tardi.d': ['コケの上は爪で歩けるので速い。水の中は泳ぎが苦手で遅い。コケ伝いに動こう', 'On moss your claws let you walk fast. In open water you swim slowly. Travel along the moss', '在苔藓上能用爪行走，速度很快。在水中游得很慢。沿着苔藓移动吧', '在苔蘚上能用爪行走，速度很快。在水中游得很慢。沿著苔蘚移動吧', '이끼 위에서는 발톱으로 걸어서 빠르다. 물속에서는 헤엄이 느리다. 이끼를 따라 움직이자', 'En el musgo tus garras te dejan caminar rápido. En aguas abiertas nadas despacio. Muévete por el musgo', 'No musgo suas garras deixam você andar rápido. Em águas abertas você nada devagar. Ande pelo musgo'],
  'toast.sneak.d': ['目のない繊毛虫は水の揺れで気づく。指やカーソルを近くに置いてそっと近づくか、コケに追いこもう', 'Eyeless ciliates sense the ripples you make. Keep your finger or cursor close to creep up slowly, or drive them into the moss', '没有眼睛的纤毛虫靠水的波动察觉你。把手指或光标放在身边慢慢靠近，或者把它们赶进苔藓里', '沒有眼睛的纖毛蟲靠水的波動察覺你。把手指或游標放在身邊慢慢靠近，或者把牠們趕進苔蘚裡', '눈이 없는 섬모충은 물의 흔들림으로 알아챈다. 손가락이나 커서를 가까이 두고 살며시 다가가거나, 이끼 쪽으로 몰아넣자', 'Los ciliados no tienen ojos y sienten tus ondas. Mantén el dedo o el cursor cerca para acercarte despacio, o acorrálalos contra el musgo', 'Ciliados não têm olhos e sentem suas ondas. Mantenha o dedo ou o cursor perto para chegar devagar, ou encurrale-os no musgo'],
  'toast.lurk.d': ['アメーバは追ってこない。でも体に触れたものは、何でも包みこんで食べる', 'Amoebas won\'t chase you, but they engulf anything that touches their body', '变形虫不会追你，但碰到它身体的东西都会被包住吃掉', '變形蟲不會追你，但碰到牠身體的東西都會被包住吃掉', '아메바는 쫓아오지 않는다. 하지만 몸에 닿은 것은 무엇이든 감싸서 먹는다', 'Las amebas no te persiguen, pero engullen todo lo que toca su cuerpo', 'Amebas não perseguem, mas englobam tudo o que toca o corpo delas'],
  'toast.engulf': ['包みこまれた', 'Engulfed', '被包住了', '被包住了', '감싸였다', 'Te han engullido', 'Você foi englobado'],
  'toast.engulf.d': ['外へ向かって泳ぎ続けると抜け出せる。中にいる間は体力が減っていく', 'Keep swimming outward to break free. You lose health while inside', '朝外面一直游就能挣脱。待在里面会不断失去体力', '朝外面一直游就能掙脫。待在裡面會不斷失去體力', '바깥쪽으로 계속 헤엄치면 빠져나올 수 있다. 안에 있는 동안 체력이 줄어든다', 'Sigue nadando hacia fuera para escapar. Pierdes salud mientras estás dentro', 'Continue nadando para fora para escapar. Você perde vida enquanto está dentro'],
  'toast.mate.d': ['相手が近づいてくる。触れると世代交代', 'A partner is coming. Touch it to start a new generation', '伴侣正在靠近。碰到就会传代', '伴侶正在靠近。碰到就會傳代', '상대가 다가온다. 닿으면 세대 교체', 'Se acerca una pareja. Tócala para crear una nueva generación', 'Um parceiro está chegando. Toque-o para criar uma nova geração'],
  'toast.part': ['新しいパーツ', 'New part', '新部件', '新部件', '새 부품', 'Nueva parte', 'Nova parte'],
  'toast.part.d': ['{name} を手に入れた。求愛コールで付け替えられる', 'You got: {name}. Use the mating call to equip it', '获得了{name}。用求偶呼唤即可装备', '獲得了{name}。用求偶呼喚即可裝備', '획득: {name}. 구애 신호로 바꿔 달 수 있다', 'Conseguiste: {name}. Se equipa con la llamada de apareamiento', 'Você conseguiu: {name}. Dá para equipar com o chamado de acasalamento'],
  'toast.meteor.d': ['鉱物のかけらが流れてきた。何か入っている', 'A mineral fragment drifts in. Something is inside', '漂来一块矿物碎片。里面好像有东西', '漂來一塊礦物碎片。裡面好像有東西', '광물 조각이 떠내려왔다. 무언가 들어 있다', 'Llega flotando un fragmento mineral. Hay algo dentro', 'Chega flutuando um fragmento mineral. Há algo dentro'],
  'toast.dna.d': ['DNAがたまった。求愛コール(Space)で相手を呼ぶと、パーツを付け替えられる', 'You have DNA to spend. Use the mating call (Space) to find a partner and change your parts', 'DNA 攒够了。用求偶呼唤(Space)叫来伴侣，就能更换部件', 'DNA 攢夠了。用求偶呼喚(Space)叫來伴侶，就能更換部件', 'DNA가 모였다. 구애 신호(Space)로 상대를 부르면 부품을 바꿔 달 수 있다', 'Tienes ADN para gastar. Usa la llamada de apareamiento (Space) para buscar pareja y cambiar tus partes', 'Você tem DNA para gastar. Use o chamado de acasalamento (Space) para achar um parceiro e trocar suas partes'],
  'toast.hatch.d': ['新しい体で孵化した', 'You hatched in a new body', '以新的身体孵化了', '以新的身體孵化了', '새로운 몸으로 부화했다', 'Has eclosionado con un cuerpo nuevo', 'Você eclodiu com um corpo novo'],
  'fx.spike': ['スパイク!', 'Spike!', '尖刺!', '尖刺!', '가시!', '¡Púa!', 'Espinho!'],

  /* 一時停止 */
  'pause.h': ['観察を中断中', 'Observation paused', '观察已暂停', '觀察已暫停', '관찰 일시정지 중', 'Observación en pausa', 'Observação pausada'],
  'pause.resume': ['再開する', 'Resume', '继续', '繼續', '계속하기', 'Reanudar', 'Continuar'],
  'pause.restart': ['最初からやり直す', 'Start over', '从头开始', '從頭開始', '처음부터 다시', 'Empezar de nuevo', 'Recomeçar'],

  /* 結果 */
  'res.cap': ['しずくが乾きはじめた', 'The droplet is starting to dry', '水滴开始干涸', '水滴開始乾涸', '물방울이 마르기 시작했다', 'La gota empieza a secarse', 'A gota começa a secar'],
  'res.h': ['休眠に入った', 'Into dormancy', '进入休眠', '進入休眠', '휴면에 들어갔다', 'En latencia', 'Em dormência'],
  'res.h.herb': ['{name}、草食として休眠に入る', '{name} goes dormant as a herbivore', '{name}以草食者身份进入休眠', '{name}以草食者身分進入休眠', '{name}, 초식으로 휴면에 들다', '{name} entra en latencia como herbívoro', '{name} entra em dormência como herbívoro'],
  'res.h.carn': ['{name}、肉食として休眠に入る', '{name} goes dormant as a carnivore', '{name}以肉食者身份进入休眠', '{name}以肉食者身分進入休眠', '{name}, 육식으로 휴면에 들다', '{name} entra en latencia como carnívoro', '{name} entra em dormência como carnívoro'],
  'res.h.omni': ['{name}、雑食として休眠に入る', '{name} goes dormant as an omnivore', '{name}以杂食者身份进入休眠', '{name}以雜食者身分進入休眠', '{name}, 잡식으로 휴면에 들다', '{name} entra en latencia como omnívoro', '{name} entra em dormência como onívoro'],
  'res.lead': ['体長およそ {um} µm まで育った。しずくが乾ききる前に体を樽のように縮め、次の雨を待つ。', 'You grew to about {um} µm long. Before the droplet dries out, you shrink into a barrel shape and wait for the next rain.', '你长到了约 {um} µm。在水滴干透之前，你把身体缩成小桶状，等待下一场雨。', '你長到了約 {um} µm。在水滴乾透之前，你把身體縮成小桶狀，等待下一場雨。', '몸길이 약 {um} µm까지 자랐다. 물방울이 다 마르기 전에 몸을 통처럼 움츠리고 다음 비를 기다린다.', 'Llegaste a medir unos {um} µm. Antes de que la gota se seque, te encoges en forma de barril y esperas la próxima lluvia.', 'Você chegou a cerca de {um} µm. Antes que a gota seque, você se encolhe em forma de barril e espera a próxima chuva.'],
  'res.lead.cyst': ['体長およそ {um} µm まで育った。しずくが乾ききる前に殻をつくってシストになり、次の雨を待つ。', 'You grew to about {um} µm long. Before the droplet dries out, you wall yourself into a cyst and wait for the next rain.', '你长到了约 {um} µm。在水滴干透之前，你形成包囊，等待下一场雨。', '你長到了約 {um} µm。在水滴乾透之前，你形成包囊，等待下一場雨。', '몸길이 약 {um} µm까지 자랐다. 물방울이 다 마르기 전에 껍질을 만들어 포낭이 되고 다음 비를 기다린다.', 'Llegaste a medir unos {um} µm. Antes de que la gota se seque, te envuelves en un quiste y esperas la próxima lluvia.', 'Você chegou a cerca de {um} µm. Antes que a gota seque, você se fecha num cisto e espera a próxima chuva.'],
  'res.time': ['かかった時間', 'Time', '用时', '用時', '걸린 시간', 'Tiempo', 'Tempo'],
  'res.time.v': ['{m}分{s}秒', '{m} min {s} s', '{m} 分 {s} 秒', '{m} 分 {s} 秒', '{m}분 {s}초', '{m} min {s} s', '{m} min {s} s'],
  'res.gen': ['世代', 'Generation', '世代', '世代', '세대', 'Generación', 'Geração'],
  'res.gen.v': ['第{n}世代', '{n}', '第{n}代', '第{n}代', '{n}세대', '{n}', '{n}'],
  'res.diet': ['食事の内訳', 'Diet', '饮食构成', '飲食構成', '식사 내역', 'Dieta', 'Dieta'],
  'res.diet.v': ['植物 {p}% ／ 動物 {a}%', 'Plants {p}% / Animals {a}%', '植物 {p}% / 动物 {a}%', '植物 {p}% / 動物 {a}%', '식물 {p}% / 동물 {a}%', 'Plantas {p}% / Animales {a}%', 'Plantas {p}% / Animais {a}%'],
  'res.kills': ['吸い尽くした相手', 'Prey drained', '吸干的猎物', '吸乾的獵物', '빨아 먹은 상대', 'Presas vaciadas', 'Presas esvaziadas'],
  'res.deaths': ['食べられた回数', 'Times eaten', '被吃次数', '被吃次數', '먹힌 횟수', 'Veces devorado', 'Vezes devorado'],
  'res.parts': ['見つけたパーツ', 'Parts found', '发现的部件', '發現的部件', '찾은 부품', 'Partes encontradas', 'Partes encontradas'],
  'res.again': ['もう一度しずくに戻る', 'Back into the droplet', '再次回到水滴', '再次回到水滴', '다시 물방울로', 'Volver a la gota', 'Voltar à gota'],
  'b.pacifist': ['平和主義者', 'Pacifist', '和平主义者', '和平主義者', '평화주의자', 'Pacifista', 'Pacifista'],
  'b.pacifist.d': ['誰も殺さずにクリア', 'Finish without killing anyone', '不杀生通关', '不殺生通關', '아무도 죽이지 않고 클리어', 'Termina sin matar a nadie', 'Termine sem matar ninguém'],
  'b.speed': ['スピード狂', 'Speed Demon', '速通狂人', '速通狂人', '스피드광', 'Demonio de la velocidad', 'Velocista'],
  'b.speed.d': ['{min}分以内にクリア', 'Finish within {min} minutes', '{min} 分钟内通关', '{min} 分鐘內通關', '{min}분 이내 클리어', 'Termina en menos de {min} minutos', 'Termine em até {min} minutos'],
  'b.complete': ['完全主義者', 'Perfectionist', '完美主义者', '完美主義者', '완벽주의자', 'Perfeccionista', 'Perfeccionista'],
  'b.complete.d': ['全パーツを発見', 'Find every part', '发现全部部件', '發現全部部件', '모든 부품 발견', 'Encuentra todas las partes', 'Encontre todas as partes'],
  'b.flawless': ['無傷の系譜', 'Unbroken Line', '无伤血脉', '無傷血脈', '무결한 계보', 'Linaje intacto', 'Linhagem intacta'],
  'b.flawless.d': ['一度も食べられずにクリア', 'Finish without ever being eaten', '一次都没被吃就通关', '一次都沒被吃就通關', '한 번도 먹히지 않고 클리어', 'Termina sin que te devoren nunca', 'Termine sem nunca ser devorado'],
  /* クリーチャーステージ(試作) */
  'cr.try': ['クリーチャーステージを試す(試作)', 'Try the creature stage (prototype)', '试玩生物阶段(试作)', '試玩生物階段(試作)', '크리처 단계 체험(시제품)', 'Probar la fase de criatura (prototipo)', 'Testar a fase de criatura (protótipo)'],
  'cr.land': ['上陸する(試作)', 'Go ashore (prototype)', '登上陆地(试作)', '登上陸地(試作)', '상륙하기(시제품)', 'Salir a tierra (prototipo)', 'Ir para a terra (protótipo)'],
  'cr.proto': ['試作 · 第1世代', 'Prototype · Generation 1', '试作 · 第1代', '試作 · 第1代', '시제품 · 1세대', 'Prototipo · Generación 1', 'Protótipo · Geração 1'],
  'cr.lineage': ['{name}の子孫', 'Descended from the {name}', '{name}的后代', '{name}的後代', '{name}의 후손', 'Desciende de: {name}', 'Descende de: {name}'],
  'cr.brain': ['脳の発達', 'Brain', '大脑发育', '大腦發育', '뇌 발달', 'Cerebro', 'Cérebro'],
  'cr.pose': ['姿', 'Posture', '姿态', '姿態', '자세', 'Postura', 'Postura'],
  'cr.pose.sprawl': ['4本足', 'Four legs', '四足', '四足', '네 발', 'Cuatro patas', 'Quatro patas'],
  'cr.pose.balance': ['しっぽで釣り合う2本足', 'Two legs, tail for balance', '用尾巴平衡的双足', '用尾巴平衡的雙足', '꼬리로 균형 잡는 두 발', 'Dos patas, cola de contrapeso', 'Duas patas, cauda de contrapeso'],
  'cr.pose.upright': ['直立の2本足', 'Upright on two legs', '直立双足', '直立雙足', '직립 두 발', 'Erguido sobre dos patas', 'Ereto sobre duas patas'],
  'cr.back': ['タイトルへ', 'Title', '返回标题', '返回標題', '타이틀로', 'Inicio', 'Início'],
  'cr.start': ['上陸した', 'You made landfall', '登上了陆地', '登上了陸地', '상륙했다', 'Has salido a tierra', 'Você chegou à terra'],
  'cr.traits': ['受け継いだ形質: {list}', 'Inherited traits: {list}', '继承的性状：{list}', '繼承的性狀：{list}', '물려받은 형질: {list}', 'Rasgos heredados: {list}', 'Traços herdados: {list}'],
  'cr.traits.none': ['受け継いだ形質: なし', 'Inherited traits: none', '继承的性状：无', '繼承的性狀：無', '물려받은 형질: 없음', 'Rasgos heredados: ninguno', 'Traços herdados: nenhum'],
  'cr.t.fangs': ['牙(吻針から)', 'Fangs (from Stylet)', '尖牙(源自口针)', '尖牙(源自口針)', '송곳니(구침에서)', 'Colmillos (del Estilete)', 'Presas (do Estilete)'],
  'cr.t.bristles': ['ひげ(ろ過口から)', 'Whiskers (from Filter mouth)', '须毛(源自滤食口)', '鬚毛(源自濾食口)', '수염(여과 입에서)', 'Bigotes (de Boca filtradora)', 'Bigodes (da Boca filtradora)'],
  'cr.t.sucker': ['吸い口(咽頭ポンプから)', 'Sucker lips (from Pharyngeal pump)', '吸盘口(源自咽泵)', '吸盤口(源自咽泵)', '빨판 입(인두 펌프에서)', 'Labios chupadores (de Bomba faríngea)', 'Lábios sugadores (da Bomba faríngea)'],
  'cr.t.spines': ['背のとげ(スパイクから)', 'Back spines (from Spike)', '背刺(源自尖刺)', '背刺(源自尖刺)', '등가시(가시에서)', 'Púas dorsales (de Púa)', 'Espinhos dorsais (do Espinho)'],
  'cr.t.poison': ['毒の斑点(ポイズンから)', 'Poison spots (from Poison)', '毒斑(源自毒素)', '毒斑(源自毒素)', '독 반점(독에서)', 'Manchas venenosas (de Veneno)', 'Manchas venenosas (do Veneno)'],
  'cr.t.electric': ['発電器官(エレクトリックから)', 'Electric organs (from Electric)', '发电器官(源自电击)', '發電器官(源自電擊)', '발전 기관(전기에서)', 'Órganos eléctricos (de Eléctrico)', 'Órgãos elétricos (do Elétrico)'],
  'cr.t.fin': ['尾びれ(フラジェラから)', 'Tail fin (from Flagellum)', '尾鳍(源自鞭毛)', '尾鰭(源自鞭毛)', '꼬리지느러미(편모에서)', 'Aleta caudal (de Flagelo)', 'Barbatana caudal (do Flagelo)'],
  'cr.t.agile': ['身軽な体', 'Nimble body', '灵巧的身体', '靈巧的身體', '날렵한 몸', 'Cuerpo ágil', 'Corpo ágil'],
  'cr.t.jump': ['跳ぶ後ろ足(ジェットから)', 'Leaping hind legs (from Jet)', '弹跳后腿(源自喷射)', '彈跳後腿(源自噴射)', '도약 뒷다리(제트에서)', 'Patas traseras saltadoras (de Chorro)', 'Patas traseiras saltadoras (do Jato)'],
  'cr.t.eyes': ['よく見える目(眼点から)', 'Keen eyes (from Eyespot)', '敏锐的眼睛(源自眼点)', '敏銳的眼睛(源自眼點)', '밝은 눈(안점에서)', 'Ojos agudos (de Mancha ocular)', 'Olhos aguçados (da Mancha ocular)'],
  'cr.ab': ['特技: {name}', 'Skill: {name}', '特技：{name}', '特技：{name}', '특기: {name}', 'Habilidad: {name}', 'Habilidade: {name}'],
  'cr.ab.roar': ['威嚇', 'Roar', '威吓', '威嚇', '위협', 'Rugido', 'Rugido'],
  'cr.ab.roar.d': ['近くの肉食をひるませ、小さな虫を一瞬すくませる(Space)', 'Makes nearby carnivores back off and freezes small bugs for a moment (Space)', '让附近的肉食者退缩，并让小虫短暂僵住(Space)', '讓附近的肉食者退縮，並讓小蟲短暫僵住(Space)', '근처 육식 생물을 움츠러들게 하고 작은 벌레를 잠깐 얼어붙게 한다(Space)', 'Hace retroceder a los carnívoros cercanos y paraliza un momento a los bichos (Space)', 'Faz os carnívoros próximos recuarem e paralisa os insetos por um instante (Space)'],
  'cr.ab.hide': ['身をひそめる', 'Hide', '隐匿', '隱匿', '몸 숨기기', 'Ocultarse', 'Esconder-se'],
  'cr.ab.hide.d': ['地面の色に紛れ、すぐそばまで来ない限り肉食に見つからない(Space)', 'Blend into the ground; carnivores miss you unless they come very close (Space)', '融入地面颜色，除非靠得很近，否则肉食者发现不了你(Space)', '融入地面顏色，除非靠得很近，否則肉食者發現不了你(Space)', '땅 색에 섞여, 바로 곁까지 오지 않으면 육식 생물에게 들키지 않는다(Space)', 'Te confundes con el suelo; los carnívoros no te ven salvo muy de cerca (Space)', 'Você se mistura ao chão; os carnívoros só o veem de muito perto (Space)'],
  'cr.ab.call': ['仲間を呼ぶ', 'Call kin', '呼唤同伴', '呼喚同伴', '동료 부르기', 'Llamar a los tuyos', 'Chamar os seus'],
  'cr.ab.call.d': ['小さな仲間が2匹しばらくついてきて、肉食の気をそらしてくれる(Space)', 'Two small kin follow you for a while and draw carnivores away (Space)', '两只小同伴会跟随你一阵子，引开肉食者(Space)', '兩隻小同伴會跟隨你一陣子，引開肉食者(Space)', '작은 동료 두 마리가 잠시 따라와 육식 생물의 주의를 끈다(Space)', 'Dos pequeños parientes te siguen un rato y distraen a los carnívoros (Space)', 'Dois pequenos parentes o seguem por um tempo e distraem os carnívoros (Space)'],
  'cr.jump': ['跳ぶ', 'Leap', '跳跃', '跳躍', '도약', 'Saltar', 'Saltar'],
  'cr.start.herb': ['実を食べる草食。大きな肉食からは逃げる(試作)', 'A herbivore: eat fruit. Run from big carnivores (prototype)', '草食：吃果实。遇到大型肉食者就逃(试作)', '草食：吃果實。遇到大型肉食者就逃(試作)', '초식: 열매를 먹는다. 큰 육식 생물에게서는 도망친다(시제품)', 'Herbívoro: come frutos. Huye de los carnívoros grandes (prototipo)', 'Herbívoro: coma frutos. Fuja dos grandes carnívoros (protótipo)'],
  'cr.start.carn': ['小さな虫を捕まえて食べる肉食。大きな肉食からは逃げる(試作)', 'A carnivore: catch and eat small bugs. Run from big carnivores (prototype)', '肉食：捕捉并吃掉小虫。遇到大型肉食者就逃(试作)', '肉食：捕捉並吃掉小蟲。遇到大型肉食者就逃(試作)', '육식: 작은 벌레를 잡아먹는다. 큰 육식 생물에게서는 도망친다(시제품)', 'Carnívoro: atrapa y come bichos pequeños. Huye de los carnívoros grandes (prototipo)', 'Carnívoro: capture e coma pequenos insetos. Fuja dos grandes carnívoros (protótipo)'],
  'cr.start.omni': ['実も小さな虫も食べる雑食。大きな肉食からは逃げる(試作)', 'An omnivore: eat fruit and small bugs. Run from big carnivores (prototype)', '杂食：果实和小虫都吃。遇到大型肉食者就逃(试作)', '雜食：果實和小蟲都吃。遇到大型肉食者就逃(試作)', '잡식: 열매도 작은 벌레도 먹는다. 큰 육식 생물에게서는 도망친다(시제품)', 'Omnívoro: come frutos y bichos pequeños. Huye de los carnívoros grandes (prototipo)', 'Onívoro: coma frutos e pequenos insetos. Fuja dos grandes carnívoros (protótipo)'],
  'cr.fx.spike': ['背のとげが刺さり、肉食がひるんだ', 'Your back spines stung it; the carnivore backed off', '背刺扎中了它，肉食者退缩了', '背刺扎中了牠，肉食者退縮了', '등가시에 찔린 육식 생물이 물러났다', 'Tus púas lo pincharon y el carnívoro retrocedió', 'Seus espinhos o feriram e o carnívoro recuou'],
  'cr.fx.poison': ['毒が回った。この肉食はしばらく近寄ってこない', 'The poison took hold; this carnivore will keep away for a while', '毒性发作了，这只肉食者会暂时远离你', '毒性發作了，這隻肉食者會暫時遠離你', '독이 퍼졌다. 이 육식 생물은 한동안 다가오지 않는다', 'El veneno hizo efecto: este carnívoro se mantendrá lejos un rato', 'O veneno fez efeito: este carnívoro vai ficar longe por um tempo'],
  'cr.fx.electric': ['電気で肉食がしびれた', 'Your shock stunned the carnivore', '电击让肉食者麻痹了', '電擊讓肉食者麻痺了', '전기에 육식 생물이 마비되었다', 'Tu descarga aturdió al carnívoro', 'Seu choque atordoou o carnívoro'],
  'cr.fx.kill': ['大きな肉食が獲物をしとめた。食べ終えてしばらくは、何も襲わない', 'A big carnivore made a kill. Once it has eaten, it leaves everything alone for a while', '大型肉食者捕到了猎物。吃饱后的一段时间里，它不会攻击任何东西', '大型肉食者捕到了獵物。吃飽後的一段時間裡，牠不會攻擊任何東西', '큰 육식 생물이 사냥에 성공했다. 배를 채운 뒤 한동안은 아무것도 덮치지 않는다', 'Un gran carnívoro cazó una presa. Después de comer, no ataca a nada durante un rato', 'Um grande carnívoro abateu uma presa. Depois de comer, não ataca nada por um tempo'],
  'cr.fx.scavenge': ['食べ残しの肉にありついた', 'You found leftover meat', '你吃到了剩下的肉', '你吃到了剩下的肉', '먹다 남은 고기를 찾았다', 'Encontraste restos de carne', 'Você encontrou restos de carne'],
  'cr.pose.eight': ['8本足', '8 legs', '8条腿', '8條腿', '8개의 다리', '8 patas', '8 patas'],
  'cr.pose.front': ['前足を上げる', 'Front legs raised', '抬起前腿', '抬起前腿', '앞다리 들기', 'Patas delanteras alzadas', 'Patas dianteiras erguidas'],
  'cr.start.pose': ['「姿」で歩き方を切り替えられる', 'Switch how you walk with Posture', '可用「姿态」切换走法', '可用「姿態」切換走法', '「자세」로 걷는 방식을 바꿀 수 있다', 'Cambia tu forma de andar con Postura', 'Mude o jeito de andar em Postura'],
  'cr.start.slime': ['脚のないゼリーの体で、流れるように進む。水には浮く', 'A legless body of jelly that flows along. It floats on water', '没有腿的果冻身体，流动般前进。能浮在水上', '沒有腿的果凍身體，流動般前進。能浮在水上', '다리 없는 젤리 몸으로 흐르듯 나아간다. 물에 뜬다', 'Un cuerpo de gelatina sin patas que avanza fluyendo. Flota en el agua', 'Um corpo de gelatina sem patas que avança fluindo. Flutua na água'],
  'cr.chase.d': ['大きな肉食が追ってくる。逃げ切るか、自分の巣まで戻ろう', 'A big carnivore is after you. Outrun it or get back to your nest', '大型肉食者追过来了。甩掉它，或者回到自己的巢', '大型肉食者追過來了。甩掉牠，或者回到自己的巢', '큰 육식 생물이 쫓아온다. 따돌리거나 자기 둥지로 돌아가자', 'Un gran carnívoro te persigue. Escápate o vuelve a tu nido', 'Um grande carnívoro está atrás de você. Fuja ou volte ao seu ninho'],
  'cr.dead.d': ['巣の卵から生まれ直す', 'You hatch again from an egg in your nest', '从巢里的卵重新孵化', '從巢裡的卵重新孵化', '둥지의 알에서 다시 태어난다', 'Vuelves a nacer de un huevo en tu nido', 'Você nasce de novo de um ovo no seu ninho'],
  'cr.nogl': ['この端末ではクリーチャーステージを表示できない(WebGL 2 が必要)', 'This device cannot show the creature stage (WebGL 2 is required)', '此设备无法显示生物阶段(需要 WebGL 2)', '此裝置無法顯示生物階段(需要 WebGL 2)', '이 기기에서는 크리처 단계를 표시할 수 없다(WebGL 2 필요)', 'Este dispositivo no puede mostrar la fase de criatura (requiere WebGL 2)', 'Este aparelho não consegue mostrar a fase de criatura (requer WebGL 2)'],
  'cr.canvas': ['上から見た浜辺。生き物を操作して食べ物を探す', 'A shore seen from above. Steer your creature to find food', '从上方俯瞰的水边。操纵生物寻找食物', '從上方俯瞰的水邊。操縱生物尋找食物', '위에서 내려다본 물가. 생물을 조종해 먹이를 찾는다', 'Una orilla vista desde arriba. Guía a tu criatura en busca de comida', 'Uma margem vista de cima. Guie sua criatura em busca de comida'],
};

let LANG = 'ja', LI = 0;
function tt(key, v) {
  const row = STR[key];
  let s = row ? (row[LI] || row[1] || row[0]) : key;
  if (v) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
  return s;
}
const partName = id => tt('part.' + id);
const partDesc = id => tt('part.' + id + '.d');
const spName = id => tt('sp.' + id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' })[c]);

/* 言語の決め方: 共有リンクの #en など(その回だけ、保存しない) → メニューで選んだ言語 → 自動(ブラウザの言語設定) */
let LANG_PREF = 'auto';
function langFromHash() {
  const h = (location.hash || '').slice(1).toLowerCase(), L = LANGS.find(l => l.hash === h);
  return L ? L.code : null;
}
function browserLang() {
  const list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
  for (const raw of list) {
    const l = String(raw).toLowerCase();
    if (l.startsWith('ja')) return 'ja';
    if (l.startsWith('zh')) return /hant|-tw|-hk|-mo/.test(l) ? 'zh-Hant' : 'zh-Hans';
    if (l.startsWith('ko')) return 'ko';
    if (l.startsWith('es')) return 'es';
    if (l.startsWith('pt')) return 'pt-BR';
    if (l.startsWith('en')) return 'en';
  }
  return 'en';
}
function loadLangPref() {
  try { const s = localStorage.getItem('mhg.lang'); if (s === 'auto' || LANGS.some(l => l.code === s)) return s; } catch (e) { /* 保存できない環境でも動く */ }
  return 'auto';
}
const FONTS_ADDED = {};
let UIFONT = '"Zen Kaku Gothic New",sans-serif';
function applyLang(code) {
  const i = LANGS.findIndex(l => l.code === code); if (i < 0) return;
  LANG = code; LI = i;
  const root = document.documentElement;
  root.lang = code; root.classList.toggle('lat', code === 'en' || code === 'es' || code === 'pt-BR');
  const fam = LANG_FONTS[code];
  if (fam && !FONTS_ADDED[fam]) {
    FONTS_ADDED[fam] = 1;
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?' + fam + '&display=swap'; document.head.appendChild(l);
  }
  document.querySelectorAll('[data-i18n]').forEach(e => { e.textContent = tt(e.dataset.i18n); });
  document.querySelectorAll('[data-i18n-aria]').forEach(e => e.setAttribute('aria-label', tt(e.dataset.i18nAria)));
  document.querySelectorAll('[data-i18n-title]').forEach(e => { e.title = tt(e.dataset.i18nTitle); });
  document.title = tt('title');
  UIFONT = getComputedStyle(root).getPropertyValue('--f-body').trim() || UIFONT;
  if (typeof onLangChange === 'function') onLangChange();
}
/* メニューで選んだとき。'auto' ならブラウザの言語に戻し、URL の #言語 も消す */
function setLangPref(pref) {
  LANG_PREF = pref;
  try { localStorage.setItem('mhg.lang', pref); } catch (e) { /* 保存できない環境でも動く */ }
  try { history.replaceState(null, '', pref === 'auto' ? location.pathname + location.search : '#' + LANGS.find(l => l.code === pref).hash); } catch (e) { /* URLを書き換えられない環境でも動く */ }
  applyLang(pref === 'auto' ? browserLang() : pref);
}
function initLang() {
  LANG_PREF = loadLangPref();
  document.querySelectorAll('select.lang').forEach(s => s.addEventListener('change', () => setLangPref(s.value)));
  addEventListener('hashchange', () => { const c = langFromHash(); if (c && c !== LANG) applyLang(c); });
  // 自動のときは、ブラウザの言語設定を変えるとその場で切り替わる
  addEventListener('languagechange', () => { if (LANG_PREF === 'auto' && !langFromHash()) applyLang(browserLang()); });
  applyLang(langFromHash() || (LANG_PREF === 'auto' ? browserLang() : LANG_PREF));
}
