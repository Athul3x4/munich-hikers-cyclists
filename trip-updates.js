// Prepared trip details. An admin loads them under Admin > Trips. Fields given here replace the trip's own; dates set by an admin stay.
export default [
{ id: '2026-everest', rev: 1,
  title: 'Everest Base Camp', distanceKm: 120, ascentM: 6000, difficulty: 'hard',
  summary: `On foot from the airstrip at Lukla to the foot of the highest mountain on earth, through the Sherpa villages of the Khumbu. Base Camp lies at 5,364 m, and the viewpoint of Kala Patthar, the highest point of the trek, at about 5,545 m.

The stages, distances and heights below are those of the classic 12-day route, with two days to get used to the altitude.`,
  plan: `Lukla to Phakding
About 8 km, 3 to 4 hours
Fly from Kathmandu or Ramechhap to Lukla, then walk an easy first stage down the Dudh Koshi valley, past mani stones and small Sherpa settlements.
Profile: Lukla 2860, Phakding 2610

Phakding to Namche Bazaar
About 11 km, 5 to 6 hours
Follow the river to the national park gate at Monjo, cross the high Hillary suspension bridge and climb steeply to Namche, the main town of the Khumbu.
Profile: Phakding 2610, Namche Bazaar 3440

Rest day in Namche and Khumjung
Short walk to get used to the altitude
Climb to the Everest View Hotel, visit the village of Khumjung and sleep in Namche again.
Profile: Namche 3440, Everest View Hotel 3880, Namche 3440

Namche Bazaar to Tengboche
About 10 km, 5 to 6 hours
Drop to the river at Phunki Tenga, then make the long climb to Tengboche and its monastery.
Profile: Namche 3440, Phunki Tenga 3250, Tengboche 3860

Tengboche to Dingboche
About 11 km, 5 to 6 hours
Cross the Imja river and leave the last trees behind on the way to the stone-walled fields of Dingboche.
Profile: Tengboche 3860, Dingboche 4410

Rest day in Dingboche
Short climb to get used to the altitude
Walk up Nagarjun Hill above the village and come back down to sleep.
Profile: Dingboche 4410, Nagarjun Hill 5100, Dingboche 4410

Dingboche to Lobuche
About 11 km, 4 to 5 hours
Go by way of Thukla to the pass with the memorials to climbers, then beside the moraine of the Khumbu glacier.
Profile: Dingboche 4410, Thukla 4600, Lobuche 4940

Lobuche to Everest Base Camp
About 15 km, 7 to 8 hours
Leave the bags at Gorak Shep, walk on to Base Camp below the Khumbu icefall and return to Gorak Shep for the night.
Profile: Lobuche 4940, Gorak Shep 5164, Base Camp 5364, Gorak Shep 5164

Kala Patthar and down to Pheriche
About 16 km, 7 to 8 hours
Start in the dark for sunrise over Everest from Kala Patthar, the highest point of the trek. Then a long way down to Pheriche.
Profile: Gorak Shep 5164, Kala Patthar 5545, Pheriche 4370

Pheriche to Namche Bazaar
About 20 km, 6 to 7 hours
Back through Pangboche and Tengboche, with more air to breathe every hour.
Profile: Pheriche 4370, Tengboche 3860, Namche 3440

Namche Bazaar to Lukla
About 19 km, 6 to 7 hours
The last stage, down to the river and up again to Lukla.
Profile: Namche 3440, Phakding 2610, Lukla 2860

Flight back to Kathmandu
Morning flight from Lukla
Flights depend on the weather, so keep a spare day before the flight home.`,
  tips: `Altitude: Walk slowly, keep both rest days and go down if symptoms of altitude sickness get worse.
Best time: March to May and September to November.
Permits: Sagarmatha National Park, about US$30, and Khumbu Pasang Lhamu municipality, about US$20 (2026).
Insurance: Choose one that covers trekking up to 6,000 m.
Sleeping: Simple teahouses along the whole route. Bring a warm sleeping bag and a down jacket.` },
{ id: '2026-herzogstand', rev: 1,
  group: 'hike', status: 'past', title: 'Herzogstand and Heimgarten', region: 'Walchensee, Bavaria, Germany',
  startDate: '2026-10-11', endDate: '2026-10-11', dateNote: '', spots: 0, main: false,
  distanceKm: 14, ascentM: 1100, difficulty: 'medium',
  summary: `The classic ridge walk between two summits in the Bavarian Prealps, with Walchensee on one side and Kochelsee on the other.`,
  plan: `Round trip from Walchensee
About 14 km, 1,100 m up and down, 6 to 7 hours
From the valley station of the Herzogstand cable car, climb past the Herzogstandhaus to the pavilion on the Herzogstand. The narrow ridge path leads on to the Heimgarten, the higher of the two, with wire ropes at some exposed spots. The way down returns to Walchensee.
Profile: Walchensee 804, Herzogstand 1731, Heimgarten 1790, Walchensee 804`,
  tips: `The ridge: You need sure feet and a head for heights. Go only in stable weather.
Shortcut: The Herzogstand cable car saves most of the climb.
Food: Herzogstandhaus and Heimgartenhütte. Check their opening days.
Getting there: Train to Kochel, then the bus to the Herzogstandbahn stop.
Best time: May to October, on a weekday if possible.` },
{ id: '2026-everest', rev: 2, title: 'Everest Base Camp', links: 'https://www.instagram.com/reel/DZVmGnvtmmI/' },
{ id: '2027-mont-blanc', rev: 1, newDates: true,
  title: 'Mont Blanc: Courmayeur to Chamonix', startDate: '2027-07-09', endDate: '2027-07-11', dateNote: 'Waiting for final confirmation',
  summary: `Three countries on foot in three days. We start in Italy, cross the Grand Col Ferret into Switzerland and finish over the Col de Balme in France.

We walk from Friday 9 to Sunday 11 July and travel home on Monday 12 July. Two short rides, at the start of day 1 and day 3, skip the valley sections, so each day stays between about 11 and 16 km.`,
  plan: `Courmayeur to La Fouly
Friday 9 July, Italy to Switzerland, about 15 km, 860 m up, 900 m down, 5 to 6 hours
Take the Val Ferret bus from Courmayeur to the end of the road at Arnouva. Climb past Rifugio Elena, with the Pré-de-Bar glacier and the Grandes Jorasses in view, to the Grand Col Ferret on the border. Walk down the grassy Swiss side past the La Peule farm to La Fouly for the night.
Profile: Arnouva 1769, Rifugio Elena 2062, Grand Col Ferret 2537, La Fouly 1610

La Fouly to Champex-Lac
Saturday 10 July, Switzerland, about 15 km, 420 m up, 4.5 to 5.5 hours
The easiest day. Follow the Dranse through pine forest, meadows and the timber hamlets of Praz-de-Fort and Issert, then climb steadily through the woods to the lake at Champex, where we spend the night.
Profile: La Fouly 1610, Praz-de-Fort 1151, Champex-Lac 1466

Trient to Chamonix
Sunday 11 July, Switzerland to France, 11 to 12.5 km, 870 to 965 m up, 790 to 840 m down, 5 to 5.5 hours
A taxi van takes us from Champex to Trient at 07:30. Climb through larch forest and open pasture to the Col de Balme, where the Mont Blanc massif and the Chamonix valley open up ahead. Walk down to Le Tour, or take the gondola to save your knees, then the bus or the Mont-Blanc Express train to Chamonix for the night.
Profile: Trient 1297, Col de Balme 2203, Le Tour 1453`,
  tips: `Getting there: Travel to Courmayeur on Thursday 8 or Friday 9 July. If you come on Thursday, you spend one extra night there.
Getting home: Bus from Chamonix back to Courmayeur on Monday 12 July, then home.
Nights: 9 July La Fouly, 10 July Champex, 11 July Chamonix.
Bookings: Beds first, the taxi van by May and the bus back in June.
Money: Bring euros for Italy and France, and Swiss francs for buses and cafés in Switzerland.
Documents: Carry your passport or national ID card. Check visa rules if you travel on a non-EU passport.
Buses: Check the 2027 summer timetables before the trip.` },
{ id: '2027-june-ride', rev: 1,
  title: 'Five Rivers Cycle Route', region: 'Regensburg, Nuremberg and Amberg, Bavaria',
  distanceKm: 295, ascentM: 570, difficulty: 'easy',
  routeUrl: 'https://www.outdooractive.com/en/route/cycling/bayerischer-wald/five-rivers-cycle-route-official-version-/113255835/',
  summary: `A loop from Regensburg along the Danube, Altmühl, Pegnitz, Vils and Naab, with the old Ludwig canal in between. Mostly flat and away from traffic.

The official route has five stages. We ride it in four days, from Friday to Monday, by joining the first two.`,
  plan: `Regensburg to Berching
Friday 11 June, about 83 km
Follow the Danube past Bad Abbach to Kelheim, where the Liberation Hall stands above the town. Then turn into the Altmühl valley by way of Riedenburg, Dietfurt and Beilngries to the walled old town of Berching.

Berching to Nuremberg
Saturday 12 June, about 73 km
On the gravel towpaths of the old Ludwig canal by way of Neumarkt to Nuremberg.

Nuremberg to Amberg
Sunday 13 June, about 75 km
Up the Pegnitz valley through Lauf and Hersbruck. The only real hills come near Neukirchen, where the route crosses the European watershed. Then past Sulzbach-Rosenberg to Amberg.

Amberg to Regensburg
Monday 14 June, about 64 km
Along the Vils, partly on a former railway line, to the artists' village of Kallmünz. From there the Naab leads back to the Danube and Regensburg.`,
  tips: `Getting there: Train or car to Regensburg. Check in advance whether your train takes bikes.
Bike: Much of the route is gravel, so choose a touring, gravel or trekking bike.
Shorter options: There are stations in Neumarkt, Nuremberg, Lauf, Hersbruck, Sulzbach-Rosenberg and Amberg if you want to join late or leave early.
Nights: Berching, Nuremberg and Amberg. Book early for a June weekend.
Longest day: The first one, about 83 km.` },
];
