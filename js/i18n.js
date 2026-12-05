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
  'trait.amoeba': ['小さな獲物なら体のどこで触れても包みこむ雑食。遅いが体力が多く、毒が効かない。', 'An omnivore that engulfs small prey with any part of its body. Slow, but tough and immune to poison.', '小猎物用身体任何部位碰到都能包住吃掉的杂食者。行动慢，但体力多，不怕毒。', '小獵物用身體任何部位碰到都能包住吃掉的雜食者。行動慢，但體力多，不怕毒。', '작은 먹이는 몸 어디로 닿아도 감싸는 잡식. 느리지만 체력이 많고 독이 듣지 않는다.', 'Omnívoro que engulle presas pequeñas con cualquier parte del cuerpo. Lento, pero resistente e inmune al veneno.', 'Onívoro que engloba presas pequenas com qualquer parte do corpo. Lento, mas resistente e imune a veneno.'],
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
  'res.ms.brain': ['脳が発達した', 'The brain developed', '大脑发达了', '大腦發達了', '뇌가 발달했다', 'El cerebro se desarrolló', 'O cérebro se desenvolveu'],
  'res.ms.brain.d': ['頭に神経が集まり、考えるための塊になった。', 'Nerves gathered in the head into a knot for thinking.', '神经聚集到头部，形成了用来思考的团块。', '神經聚集到頭部，形成了用來思考的團塊。', '머리에 신경이 모여 생각하기 위한 덩어리가 되었다.', 'Los nervios se reunieron en la cabeza y formaron un nudo para pensar.', 'Os nervos se reuniram na cabeça e formaram um nó para pensar.'],
  'res.ms.colony': ['多細胞へ', 'Toward many cells', '走向多细胞', '走向多細胞', '다세포로', 'Hacia la multicelularidad', 'Rumo à multicelularidade'],
  'res.ms.colony.d': ['分かれた仲間と離れずに寄り集まり、ひとつの体として生きはじめた。', 'Your split-off kin stayed close and began to live as one body.', '分裂出的同伴没有离开，聚在一起，开始作为一个身体生活。', '分裂出的同伴沒有離開，聚在一起，開始作為一個身體生活。', '갈라져 나온 동료들이 떠나지 않고 모여, 하나의 몸으로 살기 시작했다.', 'Tus parientes divididos se quedaron juntos y empezaron a vivir como un solo cuerpo.', 'Seus parentes divididos ficaram juntos e começaram a viver como um só corpo.'],
  'res.card.herb': ['群れの知恵', 'Wisdom of the Swarm', '群体智慧', '群體智慧', '무리의 지혜', 'Sabiduría del enjambre', 'Sabedoria do enxame'],
  'res.card.herb.d': ['争いを避け、仲間と群れて生きのびる系統。', 'A lineage that avoids fights and survives by sticking together.', '避开争斗、与同伴成群生存的谱系。', '避開爭鬥、與同伴成群生存的譜系。', '싸움을 피하고 동료와 무리 지어 살아남는 계통.', 'Un linaje que evita las peleas y sobrevive en grupo.', 'Uma linhagem que evita brigas e sobrevive em grupo.'],
  'res.card.carn': ['狩人の血', 'Hunter\'s Blood', '猎手之血', '獵手之血', '사냥꾼의 피', 'Sangre de cazador', 'Sangue de caçador'],
  'res.card.carn.d': ['獲物を追い、力で生きのびる系統。', 'A lineage that chases prey and survives by strength.', '追逐猎物、凭力量生存的谱系。', '追逐獵物、憑力量生存的譜系。', '먹이를 쫓아 힘으로 살아남는 계통.', 'Un linaje que persigue presas y sobrevive por la fuerza.', 'Uma linhagem que persegue presas e sobrevive pela força.'],
  'res.card.omni': ['しなやかな胃袋', 'Flexible Stomach', '柔韧的胃袋', '柔韌的胃袋', '유연한 위장', 'Estómago flexible', 'Estômago flexível'],
  'res.card.omni.d': ['何でも食べ、どこででも生きのびる系統。', 'A lineage that eats anything and survives anywhere.', '什么都吃、在哪里都能生存的谱系。', '什麼都吃、在哪裡都能生存的譜系。', '무엇이든 먹고 어디서든 살아남는 계통.', 'Un linaje que come de todo y sobrevive en cualquier lugar.', 'Uma linhagem que come de tudo e sobrevive em qualquer lugar.'],
  'res.card.new': ['新しいカード · 進化の記録 {n}/{all}', 'New card · Evolution record {n}/{all}', '新卡片 · 进化记录 {n}/{all}', '新卡片 · 進化紀錄 {n}/{all}', '새 카드 · 진화 기록 {n}/{all}', 'Carta nueva · Registro evolutivo {n}/{all}', 'Carta nova · Registro evolutivo {n}/{all}'],
  'res.card.old': ['記録ずみ · 進化の記録 {n}/{all}', 'Already recorded · Evolution record {n}/{all}', '已记录 · 进化记录 {n}/{all}', '已記錄 · 進化紀錄 {n}/{all}', '기록됨 · 진화 기록 {n}/{all}', 'Ya registrada · Registro evolutivo {n}/{all}', 'Já registrada · Registro evolutivo {n}/{all}'],
  'rec.h': ['進化の記録 {n}/{all}(種と食性の組み合わせごとに1枚)', 'Evolution record {n}/{all} (one card per species and diet)', '进化记录 {n}/{all}（每种生物与食性的组合各一张）', '進化紀錄 {n}/{all}（每種生物與食性的組合各一張）', '진화 기록 {n}/{all} (종과 식성 조합마다 1장)', 'Registro evolutivo {n}/{all} (una carta por especie y dieta)', 'Registro evolutivo {n}/{all} (uma carta por espécie e dieta)'],
  'rec.item': ['{name}「{card}」', '{name}: {card}', '{name}“{card}”', '{name}「{card}」', '{name} 「{card}」', '{name}: {card}', '{name}: {card}'],
  'res.perk.herb': ['天敵に気づかれにくい', 'Predators notice you less', '不容易被天敌发现', '不容易被天敵發現', '천적에게 덜 들킨다', 'Los depredadores te detectan menos', 'Os predadores te notam menos'],
  'res.perk.carn': ['泳ぎが少し速い', 'Swims a little faster', '游得稍快一些', '游得稍快一些', '조금 더 빨리 헤엄친다', 'Nadas un poco más rápido', 'Nada um pouco mais rápido'],
  'res.perk.omni': ['食べて得る成長が少し多い', 'Food gives a little more growth', '进食带来的成长稍多一些', '進食帶來的成長稍多一些', '먹어서 얻는 성장이 조금 많다', 'La comida te hace crecer un poco más', 'A comida faz você crescer um pouco mais'],
  'res.card.next': ['次に{name}で遊ぶと受け継ぐ: {perk}', 'Next time you play {name}, it inherits: {perk}', '下次以{name}游玩时继承：{perk}', '下次以{name}遊玩時繼承：{perk}', '다음에 {name}(으)로 플레이하면 물려받는다: {perk}', 'La próxima vez que juegues con {name}, hereda: {perk}', 'Na próxima vez que jogar com {name}, herda: {perk}'],
  'rec.inherit': ['受け継ぐ特性「{card}」', 'Inherits: {card}', '继承特性“{card}”', '繼承特性「{card}」', '물려받는 특성 「{card}」', 'Hereda: {card}', 'Herda: {card}'],
  'rec.inherit.on': ['受け継いだ特性「{card}」: {perk}。', 'Inherited trait "{card}": {perk}.', '继承的特性“{card}”：{perk}。', '繼承的特性「{card}」：{perk}。', '물려받은 특성 「{card}」: {perk}.', 'Rasgo heredado «{card}»: {perk}.', 'Traço herdado “{card}”: {perk}.'],
  'res.hurt': ['傷を負った回数', 'Times hurt', '受伤次数', '受傷次數', '다친 횟수', 'Veces herido', 'Vezes ferido'],
  'res.over.cap': ['観察終了', 'Observation over', '观察结束', '觀察結束', '관찰 종료', 'Fin de la observación', 'Fim da observação'],
  'res.over.h': ['{name}は食べられた', '{name} was eaten', '{name}被吃掉了', '{name}被吃掉了', '{name}은(는) 먹혔다', '{name} fue devorado', '{name} foi devorado'],
  'res.over.lead': ['{killer}に食べられた。第{stage}段階まで育ち、{m}分{s}秒生きのびた。最初からやり直そう。', 'Eaten by {killer}. You reached stage {stage} and survived {m} min {s} s. Start again from the beginning.', '被{killer}吃掉了。长到了第{stage}阶段，活了{m}分{s}秒。从头再来吧。', '被{killer}吃掉了。長到了第{stage}階段，活了{m}分{s}秒。從頭再來吧。', '{killer}에게 먹혔다. {stage}단계까지 자라 {m}분 {s}초 동안 살아남았다. 처음부터 다시 해 보자.', 'Te devoró {killer}. Llegaste a la etapa {stage} y sobreviviste {m} min {s} s. Vuelve a empezar desde el principio.', 'Você foi devorado por {killer}. Chegou à etapa {stage} e sobreviveu {m} min {s} s. Comece de novo do início.'],
  'res.over.lead.x': ['第{stage}段階まで育ち、{m}分{s}秒生きのびた。最初からやり直そう。', 'You reached stage {stage} and survived {m} min {s} s. Start again from the beginning.', '长到了第{stage}阶段，活了{m}分{s}秒。从头再来吧。', '長到了第{stage}階段，活了{m}分{s}秒。從頭再來吧。', '{stage}단계까지 자라 {m}분 {s}초 동안 살아남았다. 처음부터 다시 해 보자.', 'Llegaste a la etapa {stage} y sobreviviste {m} min {s} s. Vuelve a empezar desde el principio.', 'Chegou à etapa {stage} e sobreviveu {m} min {s} s. Comece de novo do início.'],
  'res.stage': ['到達した段階', 'Stage reached', '到达阶段', '到達階段', '도달한 단계', 'Etapa alcanzada', 'Etapa alcançada'],
  'res.retry': ['同じ生き物で最初から', 'Start over as the same creature', '用同一种生物从头开始', '用同一種生物從頭開始', '같은 생물로 처음부터', 'Empezar de nuevo con la misma criatura', 'Recomeçar com a mesma criatura'],
  'res.pick': ['生き物を選び直す', 'Choose another creature', '重新选择生物', '重新選擇生物', '생물 다시 고르기', 'Elegir otra criatura', 'Escolher outra criatura'],
  'toast.epic': ['しずくのヌシ', 'Lord of the Droplet', '水滴之主', '水滴之主', '물방울의 주인', 'Señor de la gota', 'Senhor da Gota'],
  'toast.epic.d': ['巨大なオニクマムシ。一口で食べられる。少し遅いので逃げ切れる。スパイク・ポイズン・エレクトリックなら追い払える', 'A giant water bear. It swallows you in one bite. It is a little slower than you, so you can get away. Spikes, poison or an electric shock drive it off', '巨大的熊虫。一口就能吞掉你。它比你慢一点，可以逃脱。尖刺、毒素或电击能把它赶走', '巨大的熊蟲。一口就能吞掉你。牠比你慢一點，可以逃脫。尖刺、毒素或電擊能把牠趕走', '거대한 곰벌레. 한입에 삼켜 버린다. 너보다 조금 느려서 도망칠 수 있다. 가시·독·전기로 쫓아낼 수 있다', 'Un oso de agua gigante. Te traga de un bocado. Es un poco más lento que tú, así que puedes escapar. Las púas, el veneno o una descarga lo ahuyentan', 'Um urso-d’água gigante. Ele te engole numa mordida. É um pouco mais lento que você, então dá para fugir. Espinhos, veneno ou um choque o afastam'],
  'mark.epic': ['ヌシ', 'Lord', '主', '主', '주인', 'Señor', 'Senhor'],
  'fx.epic.spike': ['とげにひるんだ', 'Flinched at the spikes', '被尖刺吓退了', '被尖刺嚇退了', '가시에 움찔했다', 'Retrocedió ante las púas', 'Recuou diante dos espinhos'],
  'fx.epic.poison': ['毒をいやがった', 'Shied from the poison', '讨厌毒雾', '討厭毒霧', '독을 싫어했다', 'Huyó del veneno', 'Fugiu do veneno'],
  'fx.epic.shock': ['しびれた', 'Stunned', '被电麻了', '被電麻了', '마비되었다', 'Aturdido', 'Atordoado'],
  'b.epic': ['ヌシ払い', 'Lord Repeller', '驱主者', '驅主者', '주인 쫓기', 'Ahuyentador', 'Espanta-Senhor'],
  'b.epic.d': ['しずくのヌシを追い払った', 'Drove off the Lord of the Droplet', '赶走了水滴之主', '趕走了水滴之主', '물방울의 주인을 쫓아냈다', 'Ahuyentaste al Señor de la gota', 'Você afastou o Senhor da Gota'],
  'toast.egg.d': ['ツボワムシの卵。どの口でも食べられる。かえった子は、食べても DNA にならない', 'A rotifer egg. Any mouth can eat it. Hatchlings give no DNA when eaten', '轮虫的卵。任何口器都能吃。刚孵出的幼体被吃掉也不会给 DNA', '輪蟲的卵。任何口器都能吃。剛孵出的幼體被吃掉也不會給 DNA', '윤충의 알. 어떤 입으로도 먹을 수 있다. 갓 깨어난 새끼는 먹어도 DNA가 되지 않는다', 'Un huevo de rotífero. Cualquier boca puede comerlo. Las crías recién nacidas no dan ADN', 'Um ovo de rotífero. Qualquer boca pode comê-lo. Filhotes recém-nascidos não dão DNA'],
  'toast.start.carn': ['肉食の{name}', '{name} (carnivore)', '肉食{name}', '肉食{name}', '육식 {name}', '{name} (carnívoro)', '{name} (carnívoro)'],
  'toast.start.carn.d': ['自分より小さい相手に口先を当てると、突き刺して吸う', 'Touch anything smaller than you with your mouth to pierce it and feed', '用口器碰到比你小的对手，就会刺入吸食', '用口器碰到比你小的對手，就會刺入吸食', '나보다 작은 상대에게 입 끝을 대면 찔러서 빨아 먹는다', 'Toca con la boca a cualquier ser más pequeño para atravesarlo y sorberlo', 'Encoste a boca em qualquer ser menor para perfurá-lo e sugá-lo'],
  'toast.start.herb': ['草食の{name}', '{name} (herbivore)', '草食{name}', '草食{name}', '초식 {name}', '{name} (herbívoro)', '{name} (herbívoro)'],
  'toast.start.herb.d': ['緑藻に口を向けると吸い寄せて食べる。大きい相手からは逃げる', 'Point your mouth at green algae to draw them in. Flee from anything bigger', '把口对准绿藻就能吸过来吃掉。遇到大的就逃', '把口對準綠藻就能吸過來吃掉。遇到大的就逃', '녹조류에 입을 향하면 빨아들여 먹는다. 큰 상대에게서는 도망친다', 'Apunta la boca a las algas verdes para atraerlas. Huye de todo lo que sea más grande', 'Aponte a boca para as algas verdes para atraí-las. Fuja de tudo o que for maior'],
  'toast.start.omni': ['雑食の{name}', '{name} (omnivore)', '杂食{name}', '雜食{name}', '잡식 {name}', '{name} (omnívoro)', '{name} (onívoro)'],
  'toast.start.omni.d': ['獲物にも緑藻にも口を当てれば吸いこむ。漂う内容物も食べられる', 'Touch prey or green algae with your mouth to take it in. Drifting remains are food too', '用口器碰到猎物或绿藻就能吸进去。漂浮的残渣也能吃', '用口器碰到獵物或綠藻就能吸進去。漂浮的殘渣也能吃', '먹이든 녹조류든 입을 대면 빨아들인다. 떠다니는 잔해도 먹을 수 있다', 'Toca presas o algas verdes con la boca para absorberlas. Los restos a la deriva también son comida', 'Encoste a boca em presas ou algas verdes para absorvê-las. Restos à deriva também são comida'],
  'toast.grow': ['成長した', 'You grew', '长大了', '長大了', '성장했다', 'Has crecido', 'Você cresceu'],
  'toast.grow.d': ['対物レンズを {lens} に切り替え。まわりの大きさが変わる', 'Switching to the {lens} objective. Everything around you changes size', '物镜切换为 {lens}。周围的大小都变了', '物鏡切換為 {lens}。周圍的大小都變了', '대물렌즈를 {lens}로 바꾼다. 주변의 크기가 달라진다', 'Cambio al objetivo {lens}. Todo a tu alrededor cambia de tamaño', 'Troca para a objetiva {lens}. Tudo ao redor muda de tamanho'],
  'toast.eaten': ['食べられた', 'Eaten', '被吃掉了', '被吃掉了', '먹혔다', 'Te han devorado', 'Você foi devorado'],
  'toast.eaten.d': ['この個体の旅はここで終わり', 'This one\'s journey ends here', '这个个体的旅程到此结束', '這個個體的旅程到此結束', '이 개체의 여정은 여기서 끝', 'El viaje de este individuo termina aquí', 'A jornada deste indivíduo termina aqui'],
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
  'res.parts': ['見つけたパーツ', 'Parts found', '发现的部件', '發現的部件', '찾은 부품', 'Partes encontradas', 'Partes encontradas'],
  'res.again': ['もう一度しずくに戻る', 'Back into the droplet', '再次回到水滴', '再次回到水滴', '다시 물방울로', 'Volver a la gota', 'Voltar à gota'],
  'b.pacifist': ['平和主義者', 'Pacifist', '和平主义者', '和平主義者', '평화주의자', 'Pacifista', 'Pacifista'],
  'b.pacifist.d': ['誰も殺さずにクリア', 'Finish without killing anyone', '不杀生通关', '不殺生通關', '아무도 죽이지 않고 클리어', 'Termina sin matar a nadie', 'Termine sem matar ninguém'],
  'b.speed': ['スピード狂', 'Speed Demon', '速通狂人', '速通狂人', '스피드광', 'Demonio de la velocidad', 'Velocista'],
  'b.speed.d': ['{min}分以内にクリア', 'Finish within {min} minutes', '{min} 分钟内通关', '{min} 分鐘內通關', '{min}분 이내 클리어', 'Termina en menos de {min} minutos', 'Termine em até {min} minutos'],
  'b.complete': ['完全主義者', 'Perfectionist', '完美主义者', '完美主義者', '완벽주의자', 'Perfeccionista', 'Perfeccionista'],
  'b.complete.d': ['全パーツを発見', 'Find every part', '发现全部部件', '發現全部部件', '모든 부품 발견', 'Encuentra todas las partes', 'Encontre todas as partes'],
  'b.flawless': ['無傷の系譜', 'Unbroken Line', '无伤血脉', '無傷血脈', '무결한 계보', 'Linaje intacto', 'Linhagem intacta'],
  'b.flawless.d': ['一度も傷を負わずにクリア', 'Finish without ever getting hurt', '一次都没受伤就通关', '一次都沒受傷就通關', '한 번도 다치지 않고 클리어', 'Termina sin recibir ningún daño', 'Termine sem nunca se ferir'],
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
