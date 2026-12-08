import type { Species } from '../types/gameState';
import type {  Org, OrgRelation, OrgCategory, OrgGovernment } from '../types/govState';
import type { System, Planetoid, Deposit, Lane } from '../types/geoState';
import type { Character } from '../types/charState';
import { shuffle } from '../utils/shuffle';
import { generateCharacter } from './character';
import { colorPicker } from '../utils/colors';
import { PLANETOID_TAGS } from '../data/tags';
import type { PlanetoidGenerationProcess } from '../data/tags';
import { SYSTEM_NAMES, SPECIES_NAMES } from '../data/names';
import { SUCCESSION_CATALOG } from '../data/politics/succession';

//TODO: create additional sizes that can be adaptively chosen based on the number of systems we need to fit
const WIDTH_DEFAULT = 5000;
const HEIGHT_DEFAULT = 2000;

const successionTypes = Object.keys(SUCCESSION_CATALOG);

let lastDepositId = 0;


function getConnectedSystems(systems: System[]): Set<number> {
	const connected = new Set<number>([1]);

	const queue: number[] = [];
	queue.push(1);

	while(queue.length > 0){
		const currentSystemId = queue.shift()!;
		const currentSystem = systems[currentSystemId - 1];

		if(!currentSystem){
			continue;
		}

		for(const adjacentId of currentSystem.adjacentSystemIds){
			if(!connected.has(adjacentId)){
				queue.push(adjacentId);
				connected.add(adjacentId);
			}

		}
	}

	return connected;
}

function counterClockwise(SystemA: { x: number, y: number}, SystemB: { x: number, y: number}, SystemC: { x: number, y: number}): boolean {
	return (SystemC.y - SystemA.y) * (SystemB.x - SystemA.x) > (SystemB.y - SystemA.y) * (SystemC.x - SystemA.x);
}

function checkLaneOverlap(SystemA: { x: number, y: number}, SystemB: { x: number, y: number}, SystemC: { x: number, y: number}, SystemD: { x: number, y: number} ): boolean {
	return counterClockwise(SystemA, SystemC, SystemD) !== counterClockwise(SystemB, SystemC, SystemD) && counterClockwise(SystemA, SystemB, SystemC) !== counterClockwise(SystemA, SystemB, SystemD) ;
}

function checkLane(lanes: Lane[], systems: System[], systemAId: number, systemBId: number): boolean {
	const systemA = systems[systemAId - 1].position;
	const systemB = systems[systemBId - 1].position;

	for(const lane of lanes){
		console.log(lane.id);
		if(systemAId === lane.systemIdA || systemAId === lane.systemIdB || systemBId === lane.systemIdA || systemBId === lane.systemIdB){
			continue;
		}

		const systemC = systems[lane.systemIdA - 1].position;
		const systemD = systems[lane.systemIdB - 1].position



		const overlap = checkLaneOverlap(systemA, systemB, systemC, systemD);
		if(overlap){
			return true;
		}
	}

	return false;
}

function calcDistance(systemA: System, systemB: System): number {
  const dx = systemA.position.x - systemB.position.x;
  const dy = systemA.position.y - systemB.position.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function planetEnvironment(): string {
	const wetnessRoll = Math.random() * 100;
	const temperatureRoll = Math.random() * 100; //TODO: based on star type and distance?

	//TODO: gas giants also affected by star
	const gasRoll = Math.random() * 10;
	if(gasRoll > 7){
		return 'gaseous';
	}


	if(temperatureRoll > 92){
		return 'molten';
	}
	else if(wetnessRoll > 90){
		return 'ocean';
	}
	else if((wetnessRoll > 60 && wetnessRoll < 80) && (temperatureRoll > 50 && temperatureRoll < 70)){
		return 'temperate';
	}
	else if(wetnessRoll < 20 && temperatureRoll > 75){
		return 'desert';
	}
	else if(wetnessRoll < 40 && temperatureRoll > 50){
		return 'outback';
	}
	else if(wetnessRoll > 50 && temperatureRoll < 20){
		return 'frozen';
	}
	else if(wetnessRoll > 50 && temperatureRoll < 50){
		return 'taiga';
	}
	else if((wetnessRoll < 45 && temperatureRoll < 35) && (wetnessRoll > 20 && temperatureRoll > 20)){
		return 'tundra';
	}
	else if(wetnessRoll > 75 && temperatureRoll > 70){
		return 'humid';
	}
	else{
		return 'barren';
	}
}

function starType(): string {
	const envDieRoll = Math.random() * 100;
	if(envDieRoll < 50){
		return 'Red Dwarf';
	}
	else if(envDieRoll < 70){
		return 'Orange Dwarf';
	}
	else if(envDieRoll < 80){
		return 'Yellow Dwarf';
	}
	else if(envDieRoll < 85){
		return 'White Star';
	}
	else if(envDieRoll < 90){
		return 'Blue Star';
	}
	else if(envDieRoll < 94){
		return 'Blue Giant';
	}
	else{
		return 'Brown Dwarf';
	}

}

//TAG EFFECTS
function applyPlanetoidGenerationProcess(process: PlanetoidGenerationProcess, planetoid: Planetoid): Planetoid {
	const updatedPlanetoid = planetoid;

	if(process.size !== undefined){
		updatedPlanetoid.size += process.size;
	}

	return updatedPlanetoid;
}

export function generatePlanet(starId: number, system: System, nextPlanId: number): Planetoid {
	const planetoidTagKeys = Object.keys(PLANETOID_TAGS);

	let planet: Planetoid = {
		id: nextPlanId,
		name: `${system.name} ${nextPlanId}`, //probably will have a naming algorithm using both presets and derived names like this
		parentPlanetoidId: starId,
		locationSystemId: system.id,
		classification: 'planet',
		environment: planetEnvironment(),
		ownerNationId: null,
		size: 2 + Math.floor(Math.random() * 20), //no clue what scaling we're actually going to use here. right now does nothing
		buildings: [],
		structures: {
			habitats: 0
		},
		tags: [],
		deposits: [],
		resources: {}
	};

	//apply potential tag(s)
	if(Math.floor(Math.random()*20) < 2){
		const chosenTagId = planetoidTagKeys[Math.floor(Math.random() * planetoidTagKeys.length)];

		const chosenTag = PLANETOID_TAGS[chosenTagId];
		if(chosenTag.generationEffects){
			planet = applyPlanetoidGenerationProcess(chosenTag.generationEffects, planet);
		}

		planet.tags.push(chosenTagId);
	}

	planet.deposits = generatePlanetoidDeposits(planet);


	return planet;
}


export function generatePlanetoidDeposits(planetoid: Planetoid): Deposit[] {
	const newDeposits: Deposit[] = [];

	//----ROCK DEPOSITS----
	let numRockDeposits = Math.floor((Math.random() * 10) + (Math.random() * planetoid.size));
	if(planetoid.tags.includes("mineral_rich")){
		numRockDeposits += 3;
	}
	else if(planetoid.tags.includes("mineral_poor")){
		numRockDeposits -= 3;
	}


	for(let i = 0; i < numRockDeposits; i++){
		lastDepositId += 1;
		const newDeposit: Deposit = {
			id: lastDepositId,
			type: 'rocks',
			amount: Math.floor(((Math.random() * 10) + 2) * 10000),
			isVisible: true, //TODO: all visible for now until survey/discovery mechanics and techs are implemented
			difficulty: Math.floor((Math.random() * 6)),
		};

		newDeposits.push(newDeposit);
	}

	//----GAS DEPOSITS----
	let numGasDeposits = Math.floor((Math.random() * 6) + (Math.random() * planetoid.size));
	if(planetoid.tags.includes("gas_rich")){
		numGasDeposits += 3;
	}
	else if(planetoid.tags.includes("gas_poor")){
		numGasDeposits -= 3;
	}


	for(let i = 0; i < numGasDeposits; i++){
		lastDepositId += 1;
		const newDeposit: Deposit = {
			id: lastDepositId,
			type: 'gas',
			amount: Math.floor(((Math.random() * 12) + 4) * 10000),
			isVisible: true,
			difficulty: Math.floor((Math.random() * 6)),
		};

		newDeposits.push(newDeposit);
	}

	return newDeposits;
}

export function generateGalaxy (numSystems: number ): {systems: System[],  planetoids: Planetoid[], lanes: Lane[]} {
	const newGalaxy: System[] = [];
	const newPlanetoids: Planetoid[] = [];
	let nextPlanId = 0;

	const newLanes: Lane[] = [];
	let nextLaneId = 0;
	const createdLanes = new Set<string>();

	//naming dicts
	const availableSystemNames = shuffle([...SYSTEM_NAMES]);

	for(let i = 0; i < numSystems; i++){
		let systemName: string;

		systemName = availableSystemNames.pop() || `System ${i+1}`;

		const nextSystem: System = {
			id: i + 1,
			name:systemName,

			position: {
				x: Math.random() * WIDTH_DEFAULT,
				y: Math.random() * HEIGHT_DEFAULT,
			},

			adjacentSystemIds: [],
			adjacentLanes: [],
			ownerNationId: null,

			planetoids: [],
			assignedCharacter: null,
			tags: [],
		};

		//check for distance to prevent overlap
		  let overlapCounter = 0;

		while(true){
			let checkPassed = true;

			for(const system of newGalaxy){
				if(40 > calcDistance(nextSystem, system)){
					checkPassed = false;
					break;
				}
			}

			if(checkPassed){
				break;
			}
			else{
				nextSystem.position.x = Math.random() * WIDTH_DEFAULT;
				nextSystem.position.y = Math.random() * HEIGHT_DEFAULT;
			}

			overlapCounter++;
			if(overlapCounter > 30){
				nextSystem.position.x = Math.random() * WIDTH_DEFAULT;
				nextSystem.position.y = Math.random() * HEIGHT_DEFAULT;
				break;
			}
		}

			//give the system some planetoids
			const systemPlanetoids: Planetoid[] = []; //we'll stack them all up before pushing to system's object

			//set up one star. TODO: allow for binary systems?
			const star: Planetoid = {
				id: nextPlanId++,
				name: `Star ${nextSystem.name}`,
				parentPlanetoidId: null,
				locationSystemId: nextSystem.id,
				classification: 'gravWell',
				environment: starType(),
				ownerNationId: null,
				size: 80,
				buildings: [],
				structures: {
					habitats: 0
				},
				tags: [],
				deposits: [],
				resources: {}
			};

			systemPlanetoids.push(star);

			//add planets
			const numPlanetoids = Math.floor((Math.random() * 6) + (Math.random() * 4));
			for(let j = 0; j < numPlanetoids; j++){
				const asteroidFlip = Math.random() * 20;
				let planet: Planetoid;
				if(asteroidFlip > 2){
					planet = generatePlanet(star.id, nextSystem, nextPlanId);
					nextPlanId++;
				}
				else{
					planet = {
						id: nextPlanId++,
						name: `Asteroid Belt ${nextSystem.name} ${j+1}`,
						parentPlanetoidId: star.id,
						locationSystemId: nextSystem.id,
						classification: 'asteroid',
						environment: "Asteroid Belt",
						ownerNationId: null,
						size: 10,
						buildings: [],
						structures: {
							habitats: 0
						},
						tags: [],
						deposits: [],
						resources: {}
					}

					planet.deposits = generatePlanetoidDeposits(planet);

				}

				systemPlanetoids.push(planet);

				let numMoons;
				if(planet.environment === 'gaseous'){
					numMoons = Math.floor(Math.random() * 8);
				}
				else if(planet.environment === 'Asteroid Belt'){
					numMoons = 0;
				}
				else {
					numMoons = Math.floor(Math.random() * 8) - 5;
				}

				for(let k = 0; k < numMoons; k++){
					const moon: Planetoid = {
						id: nextPlanId++,
						name: `${planet.name} ${k + 1}`,
						parentPlanetoidId: planet.id,
						locationSystemId: nextSystem.id,
						classification: 'moon',
						environment: 'barren',
						ownerNationId: null,
						size: 2 + Math.floor(Math.random() * 5),
						buildings: [],
						structures: {
							habitats: 0
						},
						tags: [],
						deposits: [],
						resources: {}
					};

					moon.deposits = generatePlanetoidDeposits(moon);

					systemPlanetoids.push(moon);
				}
			}

			nextSystem.planetoids = systemPlanetoids.map(p => p.id);
			newPlanetoids.push(...systemPlanetoids);

			newGalaxy.push(nextSystem);
		}

	//set initial adjacencies
	for(const focusSystem of newGalaxy) {
		const systemDistances = newGalaxy.filter(system => system.id !== focusSystem.id).map(adjSystem => ({id: adjSystem.id, distance: calcDistance(focusSystem, adjSystem)}));

		let neighbors = systemDistances.filter(sysDis => sysDis.distance < 150);

		neighbors = shuffle(neighbors);

		//add some systems with slightly more/less expected connections
		const densityRoll = Math.floor(Math.random() * 20);
		if(densityRoll === 1){
			neighbors = neighbors.slice(0, 1);
		}
		if(densityRoll === 2){
			neighbors = neighbors.slice(0, 3);
		}
		else{
			neighbors = neighbors.slice(0, 2);
		}

		let adjacentSystemIds: number[] = [];

		for(const nSystem of neighbors){
			const systemIdA = Math.min(nSystem.id, focusSystem.id);
			const systemIdB = Math.max(nSystem.id, focusSystem.id);
			const laneKey = `${systemIdA}-${systemIdB}`;

			if(!createdLanes.has(laneKey)){
				const overlapsLanes = checkLane(newLanes, newGalaxy, systemIdA, systemIdB);

				if(overlapsLanes){
					console.log(nSystem.id);
					continue;
				}

				const lane: Lane = {
					id: nextLaneId++,
					status: "stable",

					anchorOrigin: null,

					systemIdA: systemIdA,
					systemIdB: systemIdB,
				};
				createdLanes.add(laneKey);
				newLanes.push(lane);
				const systemA = newGalaxy.find(system => system.id === systemIdA);
				const systemB = newGalaxy.find(system => system.id === systemIdB);
				if(systemA && systemB){
					systemA.adjacentLanes.push(lane.id);
					systemB.adjacentLanes.push(lane.id);
				}
			}

			adjacentSystemIds.push(nSystem.id);
		}
	}

	//make sure adjacencies reciprocate
	for(const focusSystem of newGalaxy) {
		for(const neighborId of focusSystem.adjacentSystemIds) {
			const neighborSystem = newGalaxy.find(system => system.id === neighborId);
			if(neighborSystem && !neighborSystem.adjacentSystemIds.includes(focusSystem.id)) {
				neighborSystem.adjacentSystemIds.push(focusSystem.id);
			}
		}
	}

	//ensure everything is connected


  while(true){
	const connectedSystemIds = getConnectedSystems(newGalaxy);
	let connectedSystems: System[] = [];
	let disconnectedSystems: System[] = [];
	for(const system of newGalaxy){
		if (connectedSystemIds.has(system.id)){
			connectedSystems.push(system);
		}
		else{
			disconnectedSystems.push(system);
		}
	}

    if (disconnectedSystems.length === 0) {
      console.log("Galaxy is fully connected!");
      break;
    }

  	let minDistance = 1000000;
  	let closestSystem: System | null = null;
	let closestOrphan: System | null = null;

	for(const currentOrphan of disconnectedSystems){
		for(const connectedSystem of connectedSystems){

			const distance = calcDistance(currentOrphan, connectedSystem);

			if(distance < minDistance) {
				minDistance = distance;
				closestSystem = connectedSystem;
				closestOrphan = currentOrphan;
			}
		}
	}

  	if(closestSystem && closestOrphan){
  		closestOrphan.adjacentSystemIds.push(closestSystem.id);
  		closestSystem.adjacentSystemIds.push(closestOrphan.id);

		const systemIdA = Math.min(closestOrphan.id, closestSystem.id);
		const systemIdB = Math.max(closestOrphan.id, closestSystem.id);
		const laneKey = `${Math.min(systemIdA, systemIdB)}-${Math.max(systemIdA, systemIdB)}`;

		if(!createdLanes.has(laneKey)){
			const lane: Lane = {
				id: nextLaneId++,
				status: "stable",

				anchorOrigin: null,

				systemIdA: systemIdA,
				systemIdB: systemIdB,
			};
			createdLanes.add(laneKey);
			newLanes.push(lane);
			const systemA = newGalaxy.find(system => system.id === systemIdA);
			const systemB = newGalaxy.find(system => system.id === systemIdB);
			if(systemA && systemB){
				systemA.adjacentLanes.push(lane.id);
				systemB.adjacentLanes.push(lane.id);
			}
		}
  	}
  }

  return {systems: newGalaxy, planetoids: newPlanetoids, lanes: newLanes};
}



//TODO: this is a placeholder. It should eventually take an Org's traits into consideration to determine whether it starts with different kinds of child orgs, like a religious organization, corporation, or mercenary group.
function determineChildOrgType(org: Org): OrgCategory {
	if(org){
		return 'corporation';
	}
	return 'corporation';
}

export function determineNationGovernment(): OrgGovernment {
	let newOrgGovernment =  {
		succession: "heriditary",
		leaderTermDuration: -1,
		presentTermEnd: 0,
		homeSystem: 0, //temp, to be overwritten during the findHomes phase of gameInit
	}

	const successionTypeRoll = Math.floor((Math.random() * successionTypes.length));

	newOrgGovernment.succession = successionTypes[successionTypeRoll];

	return newOrgGovernment;
}


export function generateStartingOrgs(numOrgs: number): {orgs: Org[], chars: Character[]} {
	const newOrgs: Org[] = [];
	const newChars: Character[] = [];


	for(let i = 0; i < numOrgs; i++){
		const nextOrg: Org = {
			id: i + 1,
			category: 'nationState',
			flavor: {
				name:`Nation ${i+1}`,
				color: colorPicker(),
				nameList: 'default',
			},
			government: determineNationGovernment(),
			resources: { credits: 0, rocks: 0, gas: 0},
			ownedPlanetoids: [],
			characters: {
				characterPool: [],
				leaderId: null,
			},
			parentId: null,
			childIds: [],
			diplomacy: {
				relations: {},
				incomingRequests: [],
				residentDiplomats: [],
			},
			contextHistory: {
				previousIncome: { credits: 0, rocks: 0, gas: 0 },
				buildPlan: [],
				targetSystems: [],
			},
			research: {
				researched: [],
				researchBonuses: {
					depositSurvey: 0,
					fleetCombat: 0,
				}
			}
		};

		//generate org's starting leader
		const genResult = generateCharacter(i + 1, nextOrg.flavor.nameList);
		nextOrg.characters.leaderId = genResult.newCharacter.id;
		newChars.push(genResult.newCharacter);


		const childType = determineChildOrgType(nextOrg);

		const nextChildOrg: Org = {
			id: i + numOrgs + 1,
			category: childType,
			flavor: {
				name:`Nation ${i + numOrgs + 1}`,
				color: colorPicker(),
				nameList: 'default',
			},
			government: {
				succession: "council",
				leaderTermDuration: 200,
				presentTermEnd: 200,
				homeSystem: 0, //temp, to be overwritten during the findHomes phase of gameInit
			},
			resources: { credits: 0, rocks: 0,  gas: 0 },
			ownedPlanetoids: [],
			characters: {
				characterPool: [],
				leaderId: null,
			},
			parentId: i + 1,
			childIds: [],
			diplomacy: {
				relations: {},
				incomingRequests: [],
				residentDiplomats: [],
			},
			contextHistory: {
				previousIncome: { credits: 0, rocks: 0, gas: 0 },
				buildPlan: [],
				targetSystems: [],
			},
			research: {
				researched: [],
				researchBonuses: {
					depositSurvey: 0,
					fleetCombat: 0,
				}
			}
		};

		nextOrg.childIds.push(i + numOrgs + 1);

		newOrgs.push(nextOrg);
		newOrgs.push(nextChildOrg);
	}

	//iterate through and set relations
	for(const org of newOrgs){

		for(const targetOrg of newOrgs){
			if(org.id === targetOrg.id){
				continue;
			}

			const relation: OrgRelation = {
				targetOrgId: targetOrg.id,
				status: 'peace',
				opinion: 0,
			};

			org.diplomacy.relations[targetOrg.id] = relation;
		}
	}

	return { orgs: newOrgs, chars: newChars };
}

export function generateStartingSpecies(numOrgs: number): Species[] {
	const specieses: Species[] = [];

	//naming dicts
	const availableSpeciesNames = shuffle([...SPECIES_NAMES]);

	for(let i = 0; i < numOrgs; i++){
		const newSpecies: Species = {
			id: i + 1,
			name: availableSpeciesNames.pop() || `Generic Alien ${i+1}`,
			traits: [],
			baseNeeds: {
				food: 5,
				homeGoods: 5
			}
		}

		specieses.push(newSpecies);
	}

	return specieses;
}
