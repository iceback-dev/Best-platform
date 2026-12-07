'use strict';

/**
 * ICEBACK SMART AI — multilingual assistant.
 *
 * Default mode is a fully offline, deterministic engine: no API key, no credits.
 * If OPENAI_API_KEY is present the same conversation is upgraded to a live model.
 * Business numbers are never invented: they are read from the caller's records
 * and only appended to an offline reply when the user asks a general question.
 */

const LANGUAGES = {
  en: { name: 'English', speech: 'en-US' },
  sn: 'Shona',
  nd: 'Ndebele',
  sw: 'Swahili',
  fr: 'French',
  pt: 'Portuguese',
  es: 'Spanish',
};

const LANGUAGE_NAMES = { en: 'English', sn: 'Shona', nd: 'Ndebele', sw: 'Swahili', fr: 'French', pt: 'Portuguese', es: 'Spanish' };

const KEYWORDS = {
  sn: ['mhoro', 'mhoroi', 'henyu', 'sei', 'zvakanaka', 'ndapota', 'ndinoda', 'unoda', 'munoda', 'mangwanani', 'masikati', 'manheru', 'shamwari', 'mari', 'bhizinesi', 'bhizimusi', 'chikwereti', 'kutenga', 'kutengesa', 'vanhu', 'chii', 'wakadini', 'mazvita', 'tatenda', 'ndatenda', 'mangwana', 'nhasi', 'hongu', 'kwete', 'kupi', 'batsira', 'zvinhu', 'kushanda', 'vashandi', 'mubhadharo', 'kuziva', 'pfungwa', 'kushambadza'],
  nd: ['sawubona', 'njani', 'ngiyabonga', 'ngicela', 'ngifuna', 'ufuna', 'nifuna', 'ekuseni', 'emini', 'ebusuku', 'umngane', 'imali', 'ibhizimusi', 'ukuthenga', 'ukudayisa', 'abantu', 'yini', 'unjani', 'kuhle', 'kubi', 'isikhathi', 'siza', 'izinto', 'umsebenzi', 'ngiyafuna'],
  sw: ['habari', 'jambo', 'asante', 'karibu', 'tafadhali', 'ninataka', 'unataka', 'pesa', 'biashara', 'kununua', 'kuuza', 'watu', 'nini', 'vipi', 'pole', 'ndiyo', 'hapana', 'kesho', 'leo', 'bei', 'msaada', 'nisaidie'],
  fr: ['bonjour', 'salut', 'merci', 'vous', 'veux', 'argent', 'entreprise', 'acheter', 'vendre', 'gens', 'quoi', 'comment', 'demain', 'aujourdhui', 'oui', 'prix'],
  pt: ['olá', 'ola', 'obrigado', 'obrigada', 'por', 'favor', 'quero', 'quer', 'dinheiro', 'negocio', 'negócio', 'comprar', 'vender', 'pessoas', 'que', 'como', 'amanha', 'amanhã', 'hoje', 'sim', 'nao', 'não', 'preco', 'preço'],
  es: ['hola', 'gracias', 'por', 'favor', 'quiero', 'quieres', 'dinero', 'negocio', 'comprar', 'vender', 'gente', 'que', 'como', 'manana', 'hoy', 'sí', 'no', 'precio', 'ayuda', 'necesito'],
};

const INTENT_HINTS = {
  greeting: ['hello', 'hi ', 'hey', 'mhoro', 'sawubona', 'habari', 'bonjour', 'olá', 'hola', 'masikati', 'mangwanani'],
  pricing: ['price', 'pricing', 'plan', 'cost', 'subscription', 'mutengo', 'intengo', 'bei', 'prix', 'preço', 'precio'],
  invoice: ['invoice', 'receipt', 'quotation', 'quote', 'risiti', 'iresiti', 'facture', 'fatura', 'factura'],
  marketing: ['market', 'advert', 'promote', 'campaign', 'tiktok', 'whatsapp', 'instagram', 'facebook', 'kushambadza', 'ukukhangisa', 'tangazo'],
  idea: ['business idea', 'hustle', 'start a', 'startup', 'pfungwa', 'imibono', 'mawazo', 'idée'],
  sales: ['sales', 'sell', 'customer', 'kutengesa', 'vatengi', 'ukudayisa', 'amakhasimende', 'mauzo', 'vente', 'venta'],
  stock: ['stock', 'inventory', 'warehouse', 'zvinhu', 'izinto', 'bidhaa', 'produit', 'producto'],
  finance: ['loan', 'credit', 'cash flow', 'profit', 'expense', 'chikwereti', 'mari', 'imali', 'pesa', 'dinheiro', 'dinero'],
  jobs: ['job', 'vacancy', 'hire', 'basa', 'umsebenzi', 'kazi', 'empleo', 'emploi'],
  learning: ['learn', 'course', 'teach', 'academy', 'dzidza', 'funda', 'kujifunza', 'apprendre', 'aprender'],
  thanks: ['thank', 'mazvita', 'tatenda', 'ndatenda', 'ngiyabonga', 'asante', 'merci', 'obrigado', 'gracias'],
};

function detectLanguage(text) {
  const words = String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return 'en';
  let best = 'en';
  let bestScore = 0;
  for (const [code, list] of Object.entries(KEYWORDS)) {
    const set = new Set(list);
    const score = words.reduce((n, w) => n + (set.has(w) ? 1 : 0), 0);
    if (score > bestScore) {
      best = code;
      bestScore = score;
    }
  }
  return bestScore >= 1 ? best : 'en';
}

function detectIntent(text) {
  const t = ` ${String(text || '').toLowerCase()} `;
  // Specific topics win over small talk: "Mhoro, mutengo?" is a pricing question.
  for (const [intent, hints] of Object.entries(INTENT_HINTS)) {
    if (intent === 'thanks' || intent === 'greeting') continue;
    if (hints.some((h) => t.includes(h))) return intent;
  }
  if (INTENT_HINTS.greeting.some((h) => t.includes(h))) return 'greeting';
  if (INTENT_HINTS.thanks.some((h) => t.includes(h))) return 'thanks';
  return 'general';
}

const REPLIES = {
  greeting: {
    en: 'Hello! I am ICEBACK SMART AI. I can help with your business, sales, invoices, marketing, learning and more. What would you like to do today?',
    sn: 'Mhoro! Ndini ICEBACK SMART AI. Ndinogona kubatsira nebizinesi rako, kutengesa, ma-invoice, kushambadza nekudzidza. Chii chaunoda kuita nhasi?',
    nd: 'Sawubona! Ngingu ICEBACK SMART AI. Ngingakusiza ngebhizimusi lakho, ukudayisa, ama-invoice, ukukhangisa lokufunda. Yini ofuna ukuyenza lamuhla?',
    sw: 'Habari! Mimi ni ICEBACK SMART AI. Naweza kukusaidia na biashara yako, mauzo, ankara, matangazo na kujifunza. Unataka kufanya nini leo?',
    fr: "Bonjour ! Je suis ICEBACK SMART AI. Je peux vous aider avec votre entreprise, les ventes, les factures et le marketing. Que voulez-vous faire aujourd'hui ?",
    pt: 'Olá! Sou a ICEBACK SMART AI. Posso ajudar com o seu negócio, vendas, facturas e marketing. O que gostaria de fazer hoje?',
    es: '¡Hola! Soy ICEBACK SMART AI. Puedo ayudarte con tu negocio, ventas, facturas y marketing. ¿Qué te gustaría hacer hoy?',
  },
  pricing: {
    en: 'ICEBACK Business Cloud is free forever to start. Starter is $5/month, Professional $15/month and ICEBACK Unlimited $30/month; yearly billing saves two months. You can change plan any time from Billing.',
    sn: 'ICEBACK Business Cloud inotanga mahara zvachose. Starter i $5 pamwedzi, Professional $15 uye ICEBACK Unlimited $30 pamwedzi. Kubhadhara kwegore kunokuchengetera mwedzi miviri. Unogona kuchinja chirongwa chero nguva kubva kuBilling.',
    nd: 'ICEBACK Business Cloud iqala mahhala kuze kube phakade. Starter yi-$5 ngenyanga, Professional $15 lo ICEBACK Unlimited $30 ngenyanga. Ukubhadhara kwegore kukonga inyanga ezimbili. Ungatshintsha uhlelo noma nini kuBilling.',
    sw: 'ICEBACK Business Cloud huanza bure milele. Starter ni $5 kwa mwezi, Professional $15 na ICEBACK Unlimited $30 kwa mwezi. Kulipa kwa mwaka kunaokoa miezi miwili.',
    fr: 'ICEBACK Business Cloud est gratuit au départ. Starter 5 $/mois, Professional 15 $/mois et ICEBACK Unlimited 30 $/mois. La facturation annuelle offre deux mois.',
    pt: 'O ICEBACK Business Cloud começa grátis. Starter 5 $/mês, Professional 15 $/mês e ICEBACK Unlimited 30 $/mês. O pagamento anual poupa dois meses.',
    es: 'ICEBACK Business Cloud empieza gratis. Starter 5 $/mes, Professional 15 $/mes e ICEBACK Unlimited 30 $/mes. El pago anual ahorra dos meses.',
  },
  invoice: {
    en: 'Go to Business Cloud → Invoices → New invoice. Add the customer, the items and the price, and ICEBACK totals it for you. Mark it paid once you have actually received the money.',
    sn: 'Enda ku Business Cloud → Invoices → New invoice. Wedzera mutengi, zvinhu nemutengo, uye ICEBACK inoverenga mari yose. Isa kuti yabhadharwa kana mari yasvika chaiyo.',
    nd: 'Ya ku Business Cloud → Invoices → New invoice. Faka ikhasimende, izinto lentengo, i-ICEBACK izabalela imali yonke. Yibeke njengekhokhiwe imali isifikile.',
    sw: 'Nenda Business Cloud → Invoices → New invoice. Ongeza mteja, bidhaa na bei, ICEBACK itahesabu jumla. Weka kama imelipwa pesa ikifika.',
    fr: 'Allez dans Business Cloud → Factures → Nouvelle facture. Ajoutez le client, les articles et le prix : ICEBACK calcule le total.',
    pt: 'Vá a Business Cloud → Facturas → Nova factura. Adicione o cliente, os artigos e o preço: o ICEBACK calcula o total.',
    es: 'Ve a Business Cloud → Facturas → Nueva factura. Añade el cliente, los artículos y el precio: ICEBACK calcula el total.',
  },
  marketing: {
    en: 'ICEBACK Social Boost helps you plan genuine campaigns on WhatsApp, TikTok, Instagram and Facebook. Tell me your product and budget and I will suggest a weekly content plan.',
    sn: 'ICEBACK Social Boost inokubatsira kuronga mashambadziro chaiwo eWhatsApp, TikTok, Instagram neFacebook. Udza chigadzirwa chako nemari yaunoda kushandisa ndokukurongera hurongwa hwevhiki.',
    nd: 'ICEBACK Social Boost ikusiza ukuhlela imikhankaso yeqiniso yeWhatsApp, TikTok, Instagram leFacebook. Ngitshele umkhiqizo wakho lemali oyisebenzisayo ngikuhlelele uhlelo lweviki.',
    sw: 'ICEBACK Social Boost inakusaidia kupanga kampeni halisi za WhatsApp, TikTok, Instagram na Facebook. Niambie bidhaa yako na bajeti nikupe mpango wa wiki.',
    fr: 'ICEBACK Social Boost vous aide à planifier de vraies campagnes WhatsApp, TikTok, Instagram et Facebook. Dites-moi votre produit et votre budget.',
    pt: 'O ICEBACK Social Boost ajuda a planear campanhas reais no WhatsApp, TikTok, Instagram e Facebook. Diga-me o produto e o orçamento.',
    es: 'ICEBACK Social Boost te ayuda a planificar campañas reales en WhatsApp, TikTok, Instagram y Facebook. Dime tu producto y tu presupuesto.',
  },
  idea: {
    en: 'Simple start: pick a problem people around you already pay to solve, list your first 10 customers, and test with a small order before buying stock. Tell me your town and skills and I will suggest three concrete ideas.',
    sn: 'Mavambo ari nyore: sarudza dambudziko vanhu vari pedyo newe vanotobhadhara kuti vapedze, nyora vatengi vako gumi vekutanga, woedza nechikamu chidiki usati watenga zvakawanda. Udza taundi rako neunyanzvi hwako ndikupe pfungwa nhatu.',
    nd: 'Indlela elula yokuqala: khetha inkinga abantu abaseduze lakho sebebhadhela ukuyilungisa, bhala amakhasimende akho ayi-10 okuqala, uzame ngesiqephu esincane ngaphambi kokuthenga. Ngitshele idolobho lakho lamakhono akho ngikupe imibono emithathu.',
    sw: 'Mwanzo rahisi: chagua tatizo ambalo watu wanaolipa kutatua, andika wateja wako 10 wa kwanza, jaribu kwa kiasi kidogo kabla ya kununua bidhaa nyingi. Niambie mji wako na ujuzi wako nikupatie mawazo matatu.',
    fr: 'Un point de départ simple : choisissez un problème que les gens paient déjà pour résoudre, listez vos 10 premiers clients, testez avec une petite commande. Dites-moi votre ville et vos compétences.',
    pt: 'Um ponto de partida simples: escolha um problema que as pessoas já pagam para resolver, liste os seus 10 primeiros clientes, teste com uma encomenda pequena.',
    es: 'Un punto de partida simple: elige un problema que la gente ya paga por resolver, lista tus 10 primeros clientes y prueba con un pedido pequeño.',
  },
  sales: {
    en: 'To grow sales: record every sale in Business Cloud so you can see what actually sells, follow up with customers within 24 hours, and ask each happy customer for one referral. I can build a simple weekly target with you.',
    sn: 'Kuti utengesa zvakawanda: nyora kutengesa kwese mu Business Cloud kuti uone zvinotengesa zvechokwadi, tevera vatengi mukati memaawa 24, uye kumbira mutengi anofara kuti akuudze mumwe. Ndinogona kukugadzirira chinangwa chevhiki.',
    nd: 'Ukuze ukhuphule ukudayisa: bhala konke ukudayisa ku Business Cloud ukuze ubone okudayisayo, landelela amakhasimende phakathi kwamahora angu-24, ucele ikhasimende elijabulayo ukuthi likutshele omunye.',
    sw: 'Kukuza mauzo: rekodi mauzo yote kwenye Business Cloud, fuatilia wateja ndani ya saa 24, na omba mteja anayefurahi akutajie mwingine.',
    fr: 'Pour augmenter les ventes : enregistrez chaque vente, relancez les clients sous 24 heures et demandez une recommandation à chaque client satisfait.',
    pt: 'Para aumentar as vendas: registe cada venda, acompanhe os clientes em 24 horas e peça uma recomendação a cada cliente satisfeito.',
    es: 'Para aumentar las ventas: registra cada venta, contacta a los clientes en 24 horas y pide una recomendación a cada cliente satisfecho.',
  },
  stock: {
    en: 'Business Cloud tracks stock per product and warns you when a product reaches its low-stock level. Add products with a cost price and a selling price so profit reports stay accurate.',
    sn: 'Business Cloud inoverenga zvinhu zvese uye inokuyambira kana chigadzirwa chasvika pahuwandu hushoma. Wedzera zvinhu nemutengo wekutenga newemutengesa kuti mibairo ive yechokwadi.',
    nd: 'I-Business Cloud ibala izinto zose njalo ikuxwayise lapho umkhiqizo ufika ebunyeni obuncane. Faka imikhiqizo ngentengo yokuthenga leyokudayisa.',
    sw: 'Business Cloud inafuatilia bidhaa na kukuarifu bidhaa inapofika kiwango cha chini. Ongeza bidhaa na bei ya kununua na ya kuuza.',
    fr: "Business Cloud suit le stock et vous alerte au seuil bas. Ajoutez vos produits avec un prix d'achat et de vente.",
    pt: 'O Business Cloud controla o stock e avisa quando atinge o nível mínimo. Adicione os produtos com preço de custo e de venda.',
    es: 'Business Cloud controla el stock y te avisa cuando un producto llega al nivel mínimo. Añade tus productos con coste y precio de venta.',
  },
  finance: {
    en: 'Profit is what is left after the cost of goods and expenses. Open Reports in Business Cloud to see income, expenses and profit for any period. I never guess your numbers — they come from the records you enter.',
    sn: 'Purofiti ndiyo inosara mushure mekubvisa mutengo wezvinhu nemari yeshandiso. Vhura Reports mu Business Cloud kuti uone mari inopinda, inobuda uye purofiti. Handifungidziri nhamba dzako — dzinobva kuzvakanyorwa.',
    nd: 'Inzuzo yilokho okuseleyo emva kokukhipha intengo lezindleko. Vula Reports ku Business Cloud ubone imali engenayo, ephumayo lenzuzo. Angiqageli izibalo zakho.',
    sw: 'Faida ni kile kinachobaki baada ya gharama. Fungua Reports kwenye Business Cloud kuona mapato, matumizi na faida. Sikisia namba zako.',
    fr: 'Le profit est ce qui reste après les coûts et les dépenses. Ouvrez Rapports dans Business Cloud. Je ne devine jamais vos chiffres.',
    pt: 'O lucro é o que resta depois dos custos e despesas. Abra Relatórios no Business Cloud. Nunca invento os seus números.',
    es: 'El beneficio es lo que queda tras los costes y gastos. Abre Informes en Business Cloud. Nunca invento tus cifras.',
  },
  jobs: {
    en: 'ICEBACK Jobs lists real vacancies and freelance gigs. Create your profile, add your CV in workspace documents, and apply. Report any employer who asks for payment to get a job.',
    sn: 'ICEBACK Jobs inoratidza mabasa chaiwo nemikana yemusamandi. Gadzira profile yako, isa CV yako, uye nyorera. Taura kumushandisi anokumbira mari kuti uwane basa.',
    nd: 'ICEBACK Jobs ikhombisa imisebenzi yeqiniso. Yakha iprofile yakho, faka i-CV yakho, ufake isicelo. Bika umqatshi ofuna imali ukuze uthole umsebenzi.',
    sw: 'ICEBACK Jobs inaorodhesha nafasi halisi za kazi. Tengeneza wasifu wako, pakia CV yako, na utume maombi. Ripoti mwajiri anayedai pesa.',
    fr: 'ICEBACK Jobs liste de vraies offres. Créez votre profil, téléversez votre CV et postulez. Signalez tout employeur qui demande un paiement.',
    pt: 'O ICEBACK Jobs lista vagas reais. Crie o seu perfil, carregue o CV e candidate-se. Denuncie quem pedir pagamento.',
    es: 'ICEBACK Jobs publica vacantes reales. Crea tu perfil, sube tu CV y postula. Denuncia a quien pida dinero por un empleo.',
  },
  learn: {
    en: 'ICEBACK Academy has short lessons on business, digital marketing, financial literacy and coding. Enrol and your progress is saved; certificates are issued when you genuinely complete the lessons.',
    sn: 'ICEBACK Academy ine zvidzidzo zvebizinesi, digital marketing, ruzivo rwemari nekoding. Nyoresa uye kufambira mberi kunochengetwa. Chitupa chinopihwa chete kana wapedza zvidzidzo.',
    nd: 'ICEBACK Academy ilezifundo zebhizimusi, ukukhangisa lezokubhala ikhodi. Bhalisa, ukuthuthuka kwakho kugcinwa. Isitifiketi sinikezwa kuphela uma usuqedile.',
    sw: 'ICEBACK Academy ina masomo ya biashara, masoko na programu. Jisajili na maendeleo yako yanahifadhiwa. Cheti hutolewa ukimaliza.',
    fr: "ICEBACK Academy propose des cours sur les affaires, le marketing et le code. Votre progression est enregistrée et le certificat est délivré à la fin.",
    pt: 'A ICEBACK Academy tem cursos de negócios, marketing e programação. O seu progresso é guardado e o certificado é emitido no fim.',
    es: 'ICEBACK Academy tiene cursos de negocios, marketing y programación. Tu progreso se guarda y el certificado se emite al terminar.',
  },
  thanks: {
    en: 'You are welcome. Anything else I can help with?',
    sn: 'Mazvita. Pane chimwe chandingakubatsira nacho here?',
    nd: 'Ngiyabonga. Kukhona okunye engingakusiza ngakho?',
    sw: 'Asante. Kuna kingine ninaweza kukusaidia?',
    fr: 'Merci. Puis-je vous aider autrement ?',
    pt: 'Obrigado. Posso ajudar em mais alguma coisa?',
    es: 'Gracias. ¿Puedo ayudarte con algo más?',
  },
  general: {
    en: 'I can help with your business records, invoices, stock, marketing, learning and ICEBACK products. Could you tell me a little more about what you need?',
    sn: 'Ndinogona kubatsira nezvekutengesa, ma-invoice, zvinhu, kushambadza nekudzidza. Ndapota ndiudze zvakawanda pamusoro pezvaunoda.',
    nd: 'Ngingakusiza ngokudayisa, ama-invoice, izinto, ukukhangisa lokufunda. Ngicela ungitshele kabanzi ngalokho ofuna.',
    sw: 'Naweza kukusaidia kuhusu mauzo, ankara, bidhaa, matangazo na kujifunza. Tafadhali niambie zaidi kuhusu unachohitaji.',
    fr: "Je peux vous aider avec les ventes, les factures, le stock, le marketing et la formation. Dites-m'en plus sur votre besoin.",
    pt: 'Posso ajudar com vendas, facturas, stock, marketing e formação. Diga-me mais sobre o que precisa.',
    es: 'Puedo ayudarte con ventas, facturas, inventario, marketing y formación. Cuéntame más sobre lo que necesitas.',
  },
};

function offlineReply({ text, language, business }) {
  const intent = detectIntent(text);
  const lang = REPLIES[intent][language] ? language : 'en';
  let reply = REPLIES[intent][lang];
  if (business && intent === 'general') {
    const facts = {
      en: `\n\nYour workspace "${business.name}" currently holds ${business.customers} customers, ${business.products} products and ${business.invoices} invoices.`,
      sn: `\n\nBasa rako "${business.name}" rine vatengi ${business.customers}, zvinhu ${business.products} uye ma-invoice ${business.invoices}.`,
      nd: `\n\nIbhizimusi lakho "${business.name}" linamakhasimende ${business.customers}, izinto ${business.products} lama-invoice ${business.invoices}.`,
    }[lang];
    if (facts) reply += facts;
  }
  return reply;
}

/** Optional upgrade path: a real model when a key is configured. Never fakes success. */
async function providerReply({ text, language, history }) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  const base = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const messages = [
    {
      role: 'system',
      content: `You are ICEBACK SMART AI, the business assistant of ICEBACK TECHNOLOGIES (Zimbabwe, serving Africa and the world). Always answer in ${LANGUAGE_NAMES[language] || 'English'}. Be concise, practical and honest. Never invent business statistics, never claim a payment, GPS fix or social-media post succeeded. For money movements ask the user to confirm in the app.`,
    },
    ...(history || []).slice(-8).map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content })),
    { role: 'user', content: text },
  ];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, messages, temperature: 0.5, max_tokens: 600 }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    return typeof content === 'string' && content.trim() ? content.trim() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { detectLanguage, detectIntent, offlineReply, providerReply, LANGUAGE_NAMES };
