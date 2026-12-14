// Data liga & tim GBL27 — semua nama tim PLESETAN (tidak berlisensi).
// Format tim: "Nama|SINGKAT|warnaUtama|warnaKedua|pola|rating"
// pola: p=polos s=garis h=hoops v=belah x=selempang c=band dada

const T = (s) => s.trim().split('\n').map((l) => l.trim()).filter(Boolean);

// Tim kasta bawah dibuat dari daftar kota
const SUFFIX = {
  ENG: ['Town', 'City', 'United', 'Rovers', 'Athletic', 'Wanderers', 'Albion', 'County'],
  GER: ['SV', 'FC', 'SC', 'TSV', 'VfB', 'Eintracht', 'Borussia', 'SpVgg'],
  ITA: ['Calcio', 'AC', 'US', 'FC', 'Virtus', 'SS', 'Sporting'],
  ESP: ['CF', 'CD', 'UD', 'Real', 'Racing', 'SD', 'Deportivo'],
  FRA: ['FC', 'AS', 'SC', 'Stade', 'Olympique', 'US', 'Racing'],
  BEL: ['FC', 'KV', 'RFC', 'KSC', 'Sporting', 'RAAL', 'KVC'],
  KSA: ['Club', 'FC', 'SC', 'United', 'Stars'],
  IDN: ['FC', 'United', 'Putra', 'Jaya', 'Muda'],
};
const COLORS = ['#c8102e', '#003399', '#ffd200', '#00843d', '#111111', '#ffffff', '#6a1b9a', '#ff6f00', '#0aa1dd', '#7b0f1d', '#2e7d32', '#1a237e', '#e91e63', '#004d40', '#f57f17', '#795548'];

function cityTeams(code, cities, ratingBase, seedOff) {
  const suf = SUFFIX[code] || SUFFIX.ENG;
  return cities.trim().split(/\s*,\s*/).map((c, i) => {
    const s = suf[(i * 7 + seedOff) % suf.length];
    const pre = ['GER', 'ITA', 'ESP', 'FRA', 'BEL'].includes(code) && i % 2 ? `${s} ${c}` : `${c} ${s}`;
    const name = code === 'IDN' ? `Pers${c.toLowerCase().slice(0, 4)} ${c}` : pre;
    const short = c.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();
    const a = COLORS[(i * 5 + seedOff * 3) % COLORS.length];
    let b = COLORS[(i * 3 + seedOff + 5) % COLORS.length];
    if (b === a) b = '#ffffff';
    const pat = 'ppsphvcx'[(i + seedOff) % 8];
    return `${name}|${short}|${a}|${b}|${pat}|${ratingBase - (i % 6)}`;
  });
}

export const COUNTRIES = [
  { code: 'ENG', name: 'Inggris', pool: 'ENG', foreign: ['FRA', 'BRA', 'POR', 'AFR', 'NED', 'ESP', 'ARG', 'EUR', 'BEL', 'GER'], region: 'EU', kit: ['#ffffff', '#1a237e'] },
  { code: 'GER', name: 'Jerman', pool: 'GER', foreign: ['FRA', 'AFR', 'EUR', 'NED', 'JPN', 'KOR', 'BRA'], region: 'EU', kit: ['#ffffff', '#111111'] },
  { code: 'ITA', name: 'Italia', pool: 'ITA', foreign: ['ARG', 'BRA', 'FRA', 'EUR', 'AFR', 'NED', 'ESP'], region: 'EU', kit: ['#0d47a1', '#ffffff'] },
  { code: 'ESP', name: 'Spanyol', pool: 'ESP', foreign: ['FRA', 'BRA', 'ARG', 'LAT', 'POR', 'AFR', 'EUR'], region: 'EU', kit: ['#c8102e', '#ffd200'] },
  { code: 'FRA', name: 'Prancis', pool: 'FRA', foreign: ['AFR', 'BRA', 'POR', 'BEL', 'ARB', 'EUR'], region: 'EU', kit: ['#1a237e', '#ffffff'] },
  { code: 'BEL', name: 'Belgia', pool: 'BEL', foreign: ['AFR', 'NED', 'FRA', 'JPN', 'EUR', 'BRA'], region: 'EU', kit: ['#c8102e', '#111111'] },
  { code: 'KSA', name: 'Arab Saudi', pool: 'KSA', foreign: ['BRA', 'POR', 'AFR', 'FRA', 'ARB', 'EUR', 'LAT'], region: 'AS', kit: ['#ffffff', '#00843d'] },
  { code: 'IDN', name: 'Indonesia', pool: 'IDN', foreign: ['BRA', 'LAT', 'AFR', 'JPN', 'EUR', 'KOR', 'AUS'], region: 'AS', kit: ['#c8102e', '#ffffff'] },
  { code: 'JPN', name: 'Jepang', pool: 'JPN', foreign: ['BRA', 'KOR', 'AUS', 'EUR'], region: 'AS', kit: ['#1a237e', '#ffffff'] },
  { code: 'KOR', name: 'Korea Selatan', pool: 'KOR', foreign: ['BRA', 'AUS', 'EUR', 'JPN'], region: 'AS', kit: ['#c8102e', '#111111'] },
  { code: 'CHN', name: 'China', pool: 'CHN', foreign: ['BRA', 'AFR', 'EUR', 'LAT'], region: 'AS', kit: ['#c8102e', '#ffd200'] },
  { code: 'QAT', name: 'Qatar', pool: 'ARB', foreign: ['BRA', 'AFR', 'EUR', 'LAT'], region: 'AS', kit: ['#7b0f1d', '#ffffff'] },
  { code: 'UAE', name: 'Uni Emirat Arab', pool: 'ARB', foreign: ['BRA', 'AFR', 'LAT', 'EUR'], region: 'AS', kit: ['#ffffff', '#c8102e'] },
  { code: 'IRN', name: 'Iran', pool: 'IRN', foreign: ['EUR', 'AFR'], region: 'AS', kit: ['#ffffff', '#c8102e'] },
  { code: 'UZB', name: 'Uzbekistan', pool: 'UZB', foreign: ['EUR', 'AFR', 'BRA'], region: 'AS', kit: ['#ffffff', '#0aa1dd'] },
  { code: 'THA', name: 'Thailand', pool: 'THA', foreign: ['BRA', 'JPN', 'KOR', 'AFR', 'EUR'], region: 'AS', kit: ['#1a237e', '#c8102e'] },
  { code: 'VIE', name: 'Vietnam', pool: 'VIE', foreign: ['BRA', 'AFR', 'LAT'], region: 'AS', kit: ['#c8102e', '#ffd200'] },
  { code: 'MAS', name: 'Malaysia', pool: 'MAS', foreign: ['BRA', 'LAT', 'AFR', 'EUR', 'JPN'], region: 'AS', kit: ['#ffd200', '#111111'] },
  { code: 'AUS', name: 'Australia', pool: 'AUS', foreign: ['EUR', 'JPN', 'KOR', 'BRA', 'AFR'], region: 'AS', kit: ['#ffd200', '#00843d'] },
  { code: 'IND', name: 'India', pool: 'IND', foreign: ['BRA', 'AFR', 'EUR', 'AUS', 'LAT'], region: 'AS', kit: ['#0aa1dd', '#ffffff'] },
];

export const LEAGUES = [
  // ===== INDONESIA =====
  { id: 'IDN1', country: 'IDN', tier: 1, name: 'Liga Super Nusantara', teams: T(`
    Maung Bandung|MBD|#1565c0|#ffffff|p|74
    Macan Kemayoran|MKY|#f57c00|#1a237e|p|73
    Bajul Ijo Surabaya|BJS|#00843d|#ffffff|p|72
    Singo Edan Malang|SEM|#0d47a1|#ffd200|p|70
    Serdadu Tridatu|STD|#c8102e|#111111|v|71
    Juku Eja Makassar|JEM|#b71c1c|#ffd200|p|70
    Pesut Etam Samarinda|PES|#ff6f00|#111111|p|72
    Dewa Tangerang|DWT|#111111|#d4af37|p|72
    Laskar Sambernyawa|LSN|#c8102e|#111111|p|69
    Laskar Kie Raha|LKR|#e65100|#111111|c|71
    Pendekar Cisadane|PCS|#6a1b9a|#ffffff|p|67
    Badai Pasifik Biak|BPB|#00695c|#ffd200|p|66
    Laskar Sapeh Kerrap|LSK|#c8102e|#ffffff|s|68
    Kabau Sirah Padang|KSP|#c8102e|#ffffff|p|66
    Laskar Kalinyamat|LKJ|#1b5e20|#ffffff|s|65
    Presisi Bhayangkara|PBY|#1a237e|#ffd200|p|68
    Laskar Mataram Yogya|LMY|#0d47a1|#ffffff|p|65
    Macan Putih Kediri|MPK|#6a1b9a|#ffffff|p|67`) },
  { id: 'IDN2', country: 'IDN', tier: 2, name: 'Liga Championship Nusantara', teams: T(`
    Laskar Mahesa Jenar|LMJ|#0d47a1|#ffffff|p|64
    Super Elang Jawa|SEJ|#00843d|#ffffff|p|64
    Laskar Antasari|LAT|#ffd200|#111111|p|63
    Laskar Joko Tingkir|LJT|#00843d|#ffd200|p|62
    Laskar Wong Kito|LWK|#ffd200|#c8102e|s|63
    The Lobster Sidoarjo|TLS|#0aa1dd|#ffffff|p|61
    Askar Bertuah|ABR|#0d47a1|#ffd200|p|61
    Laskar Rencong|LRC|#ff6f00|#ffffff|p|61
    Ayam Kinantan Medan|AKM|#00843d|#ffffff|p|62
    Mutiara Hitam|MHT|#c8102e|#111111|v|63
    Beruang Madu Balikpapan|BMB|#0d47a1|#ffffff|p|60
    Kendal Tornado|KTD|#1a237e|#ffffff|p|60
    Adhyaksa Banten|ADB|#c8102e|#ffd200|p|60
    Laskar Patriot Bekasi|LPB|#0aa1dd|#111111|p|59
    Garuda Yaksa|GYK|#111111|#c8102e|x|61
    Laskar Sriwedari Kudus|LSR|#00695c|#ffffff|p|59`) },
  { id: 'IDN3', country: 'IDN', tier: 3, name: 'Liga Nusantara Tiga', teams: cityTeams('IDN', 'Bogor, Bojonegoro, Jember, Blitar, Ciamis, Batang, Wamena, Rembang, Serang, Tegal, Pati, Gresik, Kupang, Ternate, Jambi, Pekanbaru', 57, 2) },

  // ===== INGGRIS =====
  { id: 'ENG1', country: 'ENG', tier: 1, name: 'English Premier Liga', teams: T(`
    North London Red|NLR|#db0007|#ffffff|c|86
    West Midlands Villa|WMV|#670e36|#95bfe5|p|82
    Cherries Bay|CHB|#da291c|#111111|s|78
    Bees West London|BWL|#e30613|#ffffff|s|77
    Seagulls Sussex|SGS|#0057b8|#ffffff|s|79
    Lancashire Clarets|LCL|#6c1d45|#99d6ea|p|73
    London Blue|LDB|#034694|#ffffff|p|84
    Eagles South London|ESL|#1b458f|#c4122e|s|78
    Merseyside Blue|MSB|#003399|#ffffff|p|76
    Cottagers FC|CTG|#ffffff|#111111|p|77
    Yorkshire White|YKW|#ffffff|#1d428a|p|75
    Merseyside Red|MSR|#c8102e|#ffffff|p|87
    Man Blue|MNB|#6cabdd|#ffffff|p|87
    Man Red|MNR|#da291c|#ffffff|p|81
    Tyneside Magpies|TYM|#111111|#ffffff|s|83
    Forest Reds|FRR|#dd0000|#ffffff|p|78
    Wearside Black Cats|WBC|#eb172b|#ffffff|s|74
    North London White|NLW|#ffffff|#132257|p|80
    East London Hammers|ELH|#7a263a|#1bb1e7|c|76
    Black Country Gold|BCG|#fdb913|#231f20|p|74`) },
  { id: 'ENG2', country: 'ENG', tier: 2, name: 'English Championsip', teams: T(`
    Foxes Leicester|FXL|#003090|#fdbe11|p|73
    Saints South Coast|SSC|#d71920|#ffffff|s|72
    Tractor Boys|TRB|#0044a9|#ffffff|p|72
    Blades Sheffield|BLS|#ee2737|#ffffff|s|71
    Owls Sheffield|OWS|#0047ab|#ffffff|s|69
    Baggies Midlands|BGM|#122f67|#ffffff|s|70
    Boro Teesside|BTS|#e21a23|#ffffff|c|71
    Canaries Norfolk|CNF|#fff200|#00a650|p|70
    Sky Blues Cov|SBC|#59cbe8|#ffffff|p|71
    Hornets Herts|HRH|#fbee23|#ed2127|p|69
    Lions Docklands|LDK|#001d5e|#ffffff|p|68
    Robins Bristol|RBB|#e21a23|#ffffff|p|69
    Tigers Humber|TGH|#f5a12d|#111111|s|68
    Potters Stoke|PTS|#e03a3e|#ffffff|s|68
    Rams Derby|RMD|#ffffff|#111111|p|67
    Hoops W12|HW12|#1d5ba4|#ffffff|h|67
    Rovers Lancashire|RVL|#009ee0|#ffffff|v|68
    Lilywhites Preston|LWP|#ffffff|#1a237e|p|67
    Swans Wales|SWW|#ffffff|#111111|p|67
    Red Dragons Wrexham|RDW|#d71920|#ffffff|p|70
    Pompey South|PMS|#001489|#ffffff|p|67
    Oxford Yellows|OXY|#ffd200|#1a237e|p|66
    Millers Valley|MLV|#c8102e|#ffffff|p|66
    Cardiff Bluebirds|CFB|#0070b5|#ffffff|p|66`) },
  { id: 'ENG3', country: 'ENG', tier: 3, name: 'English Liga Satu', teams: cityTeams('ENG', 'Bolton, Wigan, Barnsley, Huddersfield, Reading, Plymouth, Peterborough, Stockport, Lincoln, Wycombe, Blackpool, Exeter, Burton, Northampton, Bradford, Mansfield, Leyton, Stevenage, Wimbledon, Doncaster', 64, 1) },

  // ===== JERMAN =====
  { id: 'GER1', country: 'GER', tier: 1, name: 'Bundes Liga Satu', teams: T(`
    Bavarian Reds|BVR|#dc052d|#ffffff|p|88
    Westfalen Gelb|WFG|#fde100|#111111|p|83
    Werkself Rhein|WSR|#e32221|#111111|p|81
    Sachsen Bulls|SXB|#ffffff|#dd0741|p|80
    Main Adler|MAD|#111111|#e1000f|p|80
    Schwaben Weiss|SWB|#ffffff|#e32219|c|79
    Breisgau SC|BRS|#111111|#e2001a|p|76
    Wolfsstadt VfL|WFS|#65b32e|#ffffff|p|76
    Fohlen Elf|FHE|#ffffff|#111111|p|75
    Kraichgau TSG|KRT|#1961b5|#ffffff|p|76
    Karneval 05|K05|#c3141e|#ffffff|p|74
    Fugger Stadt|FGS|#ba3733|#ffffff|s|73
    Eisern Kopenick|EKP|#eb1923|#ffffff|p|74
    Hanseaten Gruen|HSG|#1d9053|#ffffff|p|74
    Brenz Ostalb|BRO|#c8102e|#003399|p|72
    Kiez Piraten|KZP|#5b3a26|#ffffff|p|71
    Geissbock Koln|GBK|#ffffff|#ed1c24|p|73
    Hamburger Raute|HBR|#ffffff|#0a3f86|p|73`) },
  { id: 'GER2', country: 'GER', tier: 2, name: 'Bundes Liga Dua', teams: cityTeams('GER', 'Schalke, Hannover, Kaiserslautern, Nurnberg, Dusseldorf, Karlsruhe, Paderborn, Darmstadt, Bochum, Kiel, Hertha, Magdeburg, Elversberg, Fürth, Braunschweig, Munster, Bielefeld, Dresden', 71, 2) },
  { id: 'GER3', country: 'GER', tier: 3, name: 'Liga Ketiga Jerman', teams: cityTeams('GER', 'Rostock, Aachen, Mannheim, Essen, Saarbrucken, Wiesbaden, Ingolstadt, Osnabruck, Cottbus, Verl, Aue, Ulm, Regensburg, Duisburg, Jena, Havelse, Unterhaching, Viktoria', 64, 3) },

  // ===== ITALIA =====
  { id: 'ITA1', country: 'ITA', tier: 1, name: 'Serie Utama Italia', teams: T(`
    Nerazzurri Milano|NZM|#0068a8|#111111|s|85
    Rossoneri Milano|RSM|#fb090b|#111111|s|83
    Bianconeri Torino|BNT|#ffffff|#111111|s|83
    Partenopei Napoli|PRN|#12a0d7|#ffffff|p|85
    Lupi Capitale|LPC|#8e1f2f|#f0bc42|p|81
    Aquile Capitale|AQC|#87d8f7|#ffffff|p|79
    Dea Bergamo|DBG|#1e71b8|#111111|s|81
    Viola Firenze|VLF|#482e92|#ffffff|p|78
    Felsinei Bologna|FSB|#1a2f48|#a21c26|v|79
    Granata Torino|GRT|#8a1e03|#ffffff|p|75
    Grifone Genova|GRG|#ad1919|#002d5e|v|73
    Zebrette Friuli|ZBF|#ffffff|#111111|s|74
    Sardi Isolani|SDI|#a50044|#002350|v|72
    Salento Lupi|SLL|#ffd200|#c8102e|s|71
    Scaligeri Verona|SCV|#002f6c|#ffd200|p|71
    Crociati Parma|CRP|#ffffff|#111111|c|72
    Lariani Como|LRC|#0a3b7c|#ffffff|p|77
    Neroverdi Emilia|NVE|#00a752|#111111|s|72
    Torre Pendente|TPP|#111111|#003399|s|70
    Grigiorossi|GGR|#c8102e|#777777|s|70`) },
  { id: 'ITA2', country: 'ITA', tier: 2, name: 'Serie Kedua Italia', teams: cityTeams('ITA', 'Palermo, Sampdoria, Bari, Venezia, Empoli, Monza, Spezia, Catanzaro, Modena, Cesena, Frosinone, Reggiana, Padova, Avellino, Mantova, Juve Stabia, Carrarese, Entella, Pescara, Sudtirol', 70, 1) },
  { id: 'ITA3', country: 'ITA', tier: 3, name: 'Serie Ketiga Italia', teams: cityTeams('ITA', 'Salernitana, Vicenza, Catania, Brescia, Triestina, Benevento, Ascoli, Perugia, Ternana, Arezzo, Foggia, Cosenza, Trapani, Lecco, Novara, Alessandria, Cavese, Crotone', 63, 4) },

  // ===== SPANYOL =====
  { id: 'ESP1', country: 'ESP', tier: 1, name: 'La Lega Iberia', teams: T(`
    Merengues Chamartin|MRC|#ffffff|#febe10|p|89
    Blaugrana Catalunya|BGC|#a50044|#004d98|s|89
    Colchoneros Madrid|CLM|#cb3524|#ffffff|s|84
    Leones Bilbao|LNB|#ee2523|#ffffff|s|80
    Submarino Amarillo|SMA|#ffe667|#005187|p|80
    Verdiblancos Sevilla|VBS|#00954c|#ffffff|s|79
    Nervion Rojiblanco|NRB|#ffffff|#d81920|p|76
    Txuri Urdin|TXU|#0067b1|#ffffff|s|78
    Murcielagos Che|MCC|#ffffff|#111111|p|75
    Celestes Vigo|CLV|#8ac3ee|#ffffff|p|76
    Azulones Sur|AZS|#005999|#ffffff|p|74
    Rojillos Pamplona|RJP|#d91a21|#0a346f|p|74
    Franjirrojos Vallecas|FJV|#ffffff|#e53027|x|75
    Bermellones Isla|BMI|#e20613|#111111|p|74
    Blanquivermells Girona|BVG|#cd2534|#ffffff|s|74
    Babazorros Vitoria|BBV|#0761af|#ffffff|s|72
    Periquitos Barcelona|PQB|#007fc8|#ffffff|s|73
    Granotes Valencia|GRV|#b4053f|#004b97|s|71
    Franjiverdes Elx|FVE|#ffffff|#05642c|c|71
    Carbayones Oviedo|CBO|#0047ab|#ffffff|p|70`) },
  { id: 'ESP2', country: 'ESP', tier: 2, name: 'Segunda Iberia', teams: cityTeams('ESP', 'Las Palmas, Valladolid, Leganes, Almeria, Zaragoza, Gijon, Santander, Cadiz, Granada, Huesca, Burgos, Malaga, Cordoba, Albacete, Eibar, Castellon, Mirandes, Coruna, Ceuta, Andorra, Cultural, Leon', 70, 2) },
  { id: 'ESP3', country: 'ESP', tier: 3, name: 'Primera Federacion Iberia', teams: cityTeams('ESP', 'Tenerife, Murcia, Alcorcon, Ponferrada, Lugo, Hercules, Sabadell, Gimnastic, Merida, Algeciras, Ibiza, Osasuna B, Barakaldo, Arenas, Zamora, Talavera, Antequera, Unionistas', 63, 5) },

  // ===== PRANCIS =====
  { id: 'FRA1', country: 'FRA', tier: 1, name: 'Ligue Une Francaise', teams: T(`
    Parisiens Rouge Bleu|PRB|#004170|#da291c|c|88
    Phoceens Marseille|PHM|#ffffff|#2faee0|p|81
    Rocher Monegasque|RCM|#e51b22|#ffffff|v|80
    Dogues du Nord|DGN|#e01e13|#ffffff|p|79
    Gones Lyonnais|GLY|#ffffff|#da001a|p|79
    Aiglons Azur|AGA|#c8102e|#111111|s|77
    Sang et Or|SEO|#ec1c24|#fff200|v|78
    Rouge Breton|RGB|#e13327|#111111|p|77
    Racing Alsace|RCA|#009fe3|#ffffff|p|77
    Canaris Nantais|CNN|#fcd405|#00843d|p|73
    Violets Garonne|VLG|#3f2878|#ffffff|p|74
    Pirates Bretons|PBR|#e30613|#ffffff|p|73
    Bourgogne AJ|BAJ|#ffffff|#003399|p|72
    Scoistes Angers|SCA|#111111|#ffffff|s|71
    Ciel Havrais|CHV|#3d9ae0|#1a237e|v|71
    Merlus Lorient|MRL|#f58113|#111111|p|72
    Paris Etoile|PET|#1a237e|#ffffff|p|74
    Grenats Lorraine|GRL|#7b0f1d|#ffffff|p|71`) },
  { id: 'FRA2', country: 'FRA', tier: 2, name: 'Ligue Deux Francaise', teams: cityTeams('FRA', 'Saint-Etienne, Montpellier, Reims, Troyes, Guingamp, Bastia, Grenoble, Caen, Amiens, Laval, Rodez, Pau, Clermont, Annecy, Dunkerque, Red Star, Le Mans, Boulogne', 69, 3) },
  { id: 'FRA3', country: 'FRA', tier: 3, name: 'Nationale Francaise', teams: cityTeams('FRA', 'Bordeaux, Sochaux, Nimes, Valenciennes, Orleans, Rouen, Versailles, Nancy, Quevilly, Chateauroux, Concarneau, Aubagne, Villefranche, Bourg, Fleury, Paris 13, Stade Briochin, Caen B', 62, 6) },

  // ===== BELGIA =====
  { id: 'BEL1', country: 'BEL', tier: 1, name: 'Pro Liga Belgia', teams: T(`
    Blauw Zwart Brugge|BZB|#0072ce|#111111|s|79
    Mauves Bruxelles|MVB|#5b2c86|#ffffff|p|77
    Unionistes Saint-Gilles|USG|#ffd200|#0055a5|p|78
    Smurfen Limburg|SML|#0055a5|#ffffff|p|77
    Buffalos Gent|BFG|#0055a5|#ffffff|p|75
    Great Old Antwerp|GOA|#c8102e|#ffffff|p|74
    Rouches Liege|RCL|#e30613|#ffffff|p|73
    Kakkers Mechelen|KKM|#ffd200|#c8102e|s|72
    Zebres Carolo|ZBC|#111111|#ffffff|s|72
    Kemphanen Westerlo|KPW|#0055a5|#ffd200|p|71
    Leuven Lions|LVL|#ffffff|#00843d|p|70
    Groen Zwart Brugge|GZB|#00843d|#111111|s|70
    Kanaries Truiden|KNT|#ffd200|#0055a5|p|70
    Dender Valley|DDV|#ffffff|#0055a5|p|68
    Essevee Waregem|ESW|#c8102e|#00843d|v|69
    Loups Louviere|LLV|#00843d|#ffffff|p|67`) },
  { id: 'BEL2', country: 'BEL', tier: 2, name: 'Challenger Pro Belgia', teams: cityTeams('BEL', 'Beerschot, Kortrijk, Lommel, Lierse, Beveren, Eupen, Lokeren, Patro, Seraing, Francs Borains, RWDM, Olympic Charleroi, Deinze, Knokke, Virton, Tubize', 65, 2) },
  { id: 'BEL3', country: 'BEL', tier: 3, name: 'Nationale Satu Belgia', teams: cityTeams('BEL', 'Mons, Namur, Ostende, Hasselt, Roeselare, Aalst, Tienen, Dessel, Waasland, Ninove, Thes, Zelzate, Visé, Rochefort, Hamme, Heist', 59, 4) },

  // ===== ARAB SAUDI =====
  { id: 'KSA1', country: 'KSA', tier: 1, name: 'Liga Pro Saudi', teams: T(`
    Zaeem Riyadh|ZRY|#0055a5|#ffffff|p|82
    Alami Riyadh|ARY|#ffe600|#0a2f6c|p|81
    Ameed Jeddah|AJD|#ffd200|#111111|s|80
    Raqi Jeddah|RJD|#00843d|#ffffff|p|80
    Qadsi Khobar|QKB|#c8102e|#ffd200|p|78
    Laith Riyadh|LTR|#ffffff|#111111|p|74
    Fakhr Dammam|FKD|#00843d|#c8102e|v|74
    Sukari Buraidah|SKB|#ffd200|#1a237e|p|73
    Fateh Hasa|FTH|#0055a5|#ffffff|p|72
    Dolphins Saihat|DSH|#ffd200|#00843d|p|71
    Orange Majmaah|ORM|#ff6f00|#0055a5|p|71
    Kholood Rass|KLR|#c8102e|#111111|p|70
    Riyadh Club|RYC|#c8102e|#ffffff|p|69
    Okhdood Najran|OKN|#ad8f5a|#111111|p|69
    Damac Khamis|DMK|#c8102e|#ffd200|s|70
    Hazem Rass|HZR|#ffd200|#111111|p|68
    Najma Unaizah|NJU|#0055a5|#ffd200|p|68
    Neom Coast|NEO|#111111|#00bfa5|p|72`) },
  { id: 'KSA2', country: 'KSA', tier: 2, name: 'Liga Divisi Satu Saudi', teams: cityTeams('KSA', 'Abha, Taif, Wehda, Raed, Faisaly, Jabalain, Orubah, Batin, Jandal, Ula, Zulfi, Arabi, Adalah, Bukiryah, Tai, Diriyah', 64, 1) },
  { id: 'KSA3', country: 'KSA', tier: 3, name: 'Liga Divisi Dua Saudi', teams: cityTeams('KSA', 'Najran, Hejaz, Ansar, Kawkab, Qaisumah, Washm, Shoulla, Sadd, Muzahimiyah, Rabea, Hittin, Khaleej B, Nahda, Jeel, Hilal B, Akhdoud B', 58, 3) },

  // ===== ASIA LAINNYA =====
  { id: 'JPN1', country: 'JPN', tier: 1, name: 'J Liga Satu', teams: T(`
    Kashima Rusa|KSR|#b6002b|#1a237e|p|76
    Urawa Berlian Merah|UBM|#e6002d|#111111|p|75
    Kawasaki Frontier|KWF|#0099ff|#111111|s|75
    Yokohama Marinir|YKM|#0a3c8c|#ffffff|p|75
    Kobe Banteng|KBB|#a6192e|#111111|p|76
    Hiroshima Ungu|HRU|#5b2c86|#ffffff|p|76
    Nagoya Paus|NGP|#e60012|#ffd200|p|73
    Osaka Biru Hitam|OBH|#0055a5|#111111|s|74
    Osaka Sakura|OSK|#e95295|#1a237e|p|73
    Tokyo Heron|TKH|#1a237e|#c8102e|v|72
    Machida Zelvia|MZV|#1a237e|#ffffff|p|74
    Kashiwa Matahari|KMT|#ffd200|#111111|p|73
    Shimizu Pulse|SMP|#ff6f00|#ffffff|p|71
    Fukuoka Lebah|FKL|#1a237e|#ffffff|p|71
    Shonan Laut|SHL|#a5d6a7|#0055a5|v|70
    Kyoto Sanga Ungu|KSU|#6a1b9a|#ffffff|p|72
    Tokyo Verde|TKV|#00843d|#ffffff|p|70
    Okayama Merah|OKM|#c8102e|#ffffff|p|69
    Mito Hollyhock|MTH|#0055a5|#ffffff|p|68
    Chiba Jeff|CBJ|#ffd200|#00843d|p|69`) },
  { id: 'KOR1', country: 'KOR', tier: 1, name: 'K Liga Satu', teams: T(`
    Jeonbuk Motor Hijau|JBM|#00843d|#ffffff|p|75
    Ulsan Harimau|ULH|#0055a5|#ffd200|p|74
    Pohang Baja|PHB|#c8102e|#111111|s|73
    Seoul Raja|SLR|#c8102e|#111111|s|73
    Gangwon Biru|GWB|#ff6f00|#0055a5|p|71
    Gimcheon Prajurit|GCP|#c8102e|#ffffff|p|72
    Daejeon Ungu|DJU|#6a1b9a|#00843d|p|72
    Gwangju Kuning|GJK|#ffd200|#c8102e|p|70
    Jeju Jeruk|JJJ|#ff6f00|#ffffff|p|70
    Daegu Langit|DGL|#0aa1dd|#ffffff|p|69
    Anyang Ungu|AYU|#4a148c|#ffffff|p|69
    Suwon Samsung Biru|SSB|#0055a5|#c8102e|h|70`) },
  { id: 'CHN1', country: 'CHN', tier: 1, name: 'Liga Super Tiongkok', teams: cityTeams('ENG', 'Shanghai Port, Shanghai Shenhua, Chengdu, Beijing Guoan, Shandong, Tianjin, Zhejiang, Wuhan, Henan, Qingdao, Changchun, Shenzhen, Meizhou, Dalian, Yunnan, Qingdao Hainiu', 71, 4) },
  { id: 'QAT1', country: 'QAT', tier: 1, name: 'Liga Bintang Qatar', teams: cityTeams('KSA', 'Sadd, Duhail, Gharafa, Rayyan, Wakrah, Arabi, Shamal, Qatar SC, Umm Salal, Shahania, Khor, Shabab', 73, 2) },
  { id: 'UAE1', country: 'UAE', tier: 1, name: 'Liga Pro Emirates', teams: cityTeams('KSA', 'Ain, Shabab Ahli, Wahda, Sharjah, Jazira, Wasl, Nasr, Bani Yas, Ajman, Kalba, Ittihad Kalba, Khorfakkan, Dibba, Baniyas', 72, 1) },
  { id: 'IRN1', country: 'IRN', tier: 1, name: 'Liga Teluk Persia', teams: cityTeams('ENG', 'Persepolis, Esteghlal, Sepahan, Tractor, Foolad, Gol Gohar, Zob Ahan, Malavan, Mes Rafsanjan, Shams Azar, Kheybar, Aluminium, Esteghlal Khuzestan, Chadormalou, Havadar, Paykan', 70, 5) },
  { id: 'UZB1', country: 'UZB', tier: 1, name: 'Liga Super Uzbek', teams: cityTeams('ENG', 'Pakhtakor, Nasaf, Navbahor, Bunyodkor, Neftchi, Olympic, Andijan, Surkhon, Sogdiana, Bukhara, Dinamo Samarkand, Mashal, Qizilqum, Termez', 68, 2) },
  { id: 'THA1', country: 'THA', tier: 1, name: 'Liga Thai Satu', teams: cityTeams('ENG', 'Buriram, Bangkok, Port, Muangthong, Ratchaburi, Chonburi, BG Pathum, Bangkok United, Sukhothai, Uthai Thani, Khonkaen, Nakhon Ratchasima, Prachuap, Lamphun, Chiang Rai, Rayong', 67, 3) },
  { id: 'VIE1', country: 'VIE', tier: 1, name: 'V Liga Satu', teams: cityTeams('ENG', 'Hanoi, Nam Dinh, Cong An Hanoi, Viettel, Binh Dinh, Hai Phong, Thanh Hoa, Binh Duong, Ho Chi Minh, Quang Nam, Ha Tinh, Song Lam Nghe An, Da Nang, Hoang Anh Gia Lai', 64, 1) },
  { id: 'MAS1', country: 'MAS', tier: 1, name: 'Liga Super Malaya', teams: cityTeams('ENG', 'Johor, Selangor, Sabah, Terengganu, Kuala Lumpur, Penang, Kedah, Negeri Sembilan, Perak, Kuching, Melaka, Kelantan, Imigresen', 63, 2) },
  { id: 'AUS1', country: 'AUS', tier: 1, name: 'Liga A Australia', teams: cityTeams('ENG', 'Sydney, Melbourne Victory, Melbourne City, Central Coast, Adelaide, Brisbane, Perth, Wellington, Newcastle, Macarthur, Western Sydney, Auckland', 67, 6) },
  { id: 'IND1', country: 'IND', tier: 1, name: 'Liga Super India', teams: cityTeams('ENG', 'Mohun Bagan, Mumbai City, Bengaluru, Goa, Kerala Blasters, East Bengal, Odisha, Chennaiyin, Jamshedpur, Hyderabad, NorthEast United, Punjab, Mohammedan', 62, 4) },
];

// Kompetisi kontinental
export const CUPS = [
  { id: 'UCL', name: 'Champions Liga Eropa', short: 'UCL', color: '#0a1a4a', accent: '#c9d6ff', from: [['ENG1', 5], ['ESP1', 5], ['GER1', 5], ['ITA1', 5], ['FRA1', 4], ['BEL1', 3], ['ENG2', 1], ['ESP2', 1], ['GER2', 1], ['ITA2', 1], ['FRA2', 1], ['BEL2', 1]] },
  { id: 'ACLE', name: 'Asia Champions Liga Elite', short: 'ACLE', color: '#2b0a4a', accent: '#f0c94a', from: [['KSA1', 4], ['JPN1', 3], ['KOR1', 3], ['QAT1', 3], ['UAE1', 3], ['IRN1', 2], ['CHN1', 2], ['AUS1', 2], ['THA1', 2], ['UZB1', 2], ['IDN1', 2], ['MAS1', 1], ['VIE1', 1]] },
  { id: 'ACL2', name: 'Asia Champions Liga Dua', short: 'ACL2', color: '#0a3a2a', accent: '#9ff0c9', from: [['IDN1', 3], ['THA1', 3], ['VIE1', 2], ['MAS1', 2], ['IND1', 2], ['UZB1', 2], ['IRN1', 2], ['AUS1', 2], ['CHN1', 2], ['KSA1', 2], ['QAT1', 2], ['UAE1', 2], ['JPN1', 2], ['KOR1', 2], ['IDN2', 1], ['KSA2', 1]] },
  { id: 'ACGL', name: 'Asia Challenge Liga', short: 'ACGL', color: '#3a1a0a', accent: '#ffb27a', from: [['IDN2', 4], ['IDN1', 2], ['MAS1', 3], ['VIE1', 3], ['IND1', 3], ['THA1', 2], ['KSA2', 3], ['UZB1', 2], ['IDN3', 2], ['AUS1', 2], ['CHN1', 2], ['IRN1', 2], ['QAT1', 1], ['UAE1', 1]] },
  { id: 'GULF', name: 'Gulf Champions Liga', short: 'GCL', color: '#4a3a0a', accent: '#ffe08a', from: [['KSA1', 6], ['QAT1', 4], ['UAE1', 4], ['KSA2', 2]] },
  { id: 'UEL', name: 'Euro Liga Kedua', short: 'UEL', color: '#3a1a00', accent: '#ff9a2a', from: [['ENG1', 4], ['ESP1', 4], ['GER1', 4], ['ITA1', 4], ['FRA1', 4], ['BEL1', 4], ['ENG2', 2], ['GER2', 2], ['ITA2', 2], ['ESP2', 2]] },
];

// Tim nasional (dipakai di menu Negara / Piala Dunia)
export const NATIONS = [
  ['IDN', 'Indonesia', '#c8102e', '#ffffff', 72, 'IDN'], ['JPN', 'Jepang', '#1a237e', '#ffffff', 81, 'JPN'], ['KOR', 'Korea Selatan', '#c8102e', '#111111', 79, 'KOR'],
  ['KSA', 'Arab Saudi', '#ffffff', '#00843d', 75, 'KSA'], ['IRN', 'Iran', '#ffffff', '#c8102e', 77, 'IRN'], ['AUS', 'Australia', '#ffd200', '#00843d', 77, 'AUS'],
  ['QAT', 'Qatar', '#7b0f1d', '#ffffff', 73, 'ARB'], ['UZB', 'Uzbekistan', '#ffffff', '#0aa1dd', 75, 'UZB'], ['THA', 'Thailand', '#1a237e', '#c8102e', 68, 'THA'],
  ['VIE', 'Vietnam', '#c8102e', '#ffd200', 68, 'VIE'], ['MAS', 'Malaysia', '#ffd200', '#111111', 66, 'MAS'], ['CHN', 'China', '#c8102e', '#ffd200', 70, 'CHN'],
  ['IND', 'India', '#0aa1dd', '#ffffff', 63, 'IND'], ['ENG', 'Inggris', '#ffffff', '#1a237e', 86, 'ENG'], ['FRA', 'Prancis', '#1a237e', '#ffffff', 87, 'FRA'],
  ['ESP', 'Spanyol', '#c8102e', '#ffd200', 87, 'ESP'], ['GER', 'Jerman', '#ffffff', '#111111', 84, 'GER'], ['ITA', 'Italia', '#0d47a1', '#ffffff', 83, 'ITA'],
  ['BEL', 'Belgia', '#c8102e', '#111111', 81, 'BEL'], ['NED', 'Belanda', '#ff6f00', '#ffffff', 84, 'NED'], ['POR', 'Portugal', '#a5001e', '#00843d', 85, 'POR'],
  ['BRA', 'Brasil', '#ffd200', '#00843d', 86, 'BRA'], ['ARG', 'Argentina', '#75aadb', '#ffffff', 87, 'ARG'], ['MAR', 'Maroko', '#c8102e', '#00843d', 82, 'ARB'],
  ['SEN', 'Senegal', '#ffffff', '#00843d', 80, 'AFR'], ['NGA', 'Nigeria', '#00843d', '#ffffff', 78, 'AFR'], ['URU', 'Uruguay', '#5cbfeb', '#111111', 82, 'LAT'],
  ['COL', 'Kolombia', '#ffd200', '#1a237e', 81, 'LAT'], ['CRO', 'Kroasia', '#ffffff', '#c8102e', 82, 'EUR'], ['NOR', 'Norwegia', '#c8102e', '#ffffff', 80, 'EUR'],
  ['EGY', 'Mesir', '#c8102e', '#ffffff', 76, 'ARB'], ['IRQ', 'Irak', '#ffffff', '#00843d', 72, 'ARB'],
  ['JOR', 'Yordania', '#ffffff', '#c8102e', 71, 'ARB'], ['BHR', 'Bahrain', '#c8102e', '#ffffff', 68, 'ARB'],
].map(([code, name, c1, c2, rating, pool]) => ({ code, name, c1, c2, rating, pool }));
