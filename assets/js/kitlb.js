/* kitlb.js: the Protection tab of blitz.html (every kit's protection at Level X / Prestige II, or at a player's own
   kit levels). Wrapped so its names never clash with blitz.js; blitz.js calls KitLB.start() when the tab first opens. */
(() => {
        document.addEventListener('tt-format', (e) => {
            if (!e.detail.slot || !e.detail.slot.closest('#tab-protection')) return;
            const it = e.detail.item;
            let wrapperClass = `r-${it.rarity || 'common'}`;
            
            let h = `<span class="tt-name ${wrapperClass}">${it.name}</span>`;
            if (it.lines && it.lines.length) {
                for (const l of it.lines) {
                    const text = typeof l === 'string' ? l : l.text;
                    const cls = typeof l === 'string' ? 'c-grey' : (l.cls || 'c-grey');
                    h += `<span class="tt-line ${cls}">${text}</span>`;
                }
            }
            e.detail.html = h;
        });
        
        const chestMap = [
            {id:'saddle', name:'Horsetamer'}, {id:'arrow', name:'Ranger'}, {id:'bow', name:'Archer'}, {id:'iron_boots', name:'Astronaut'},
            {id:'witch_spawn_egg', name:'Troll'}, {id:'cooked_beef', name:'MeatMaster'}, {id:'iron_hoe', name:'Reaper'},
            {id:'player_head', name:'Shark', customImg:'img/blitz/shark.png'}, {id:'flint_and_steel', name:'RedDragon'},
            {id:'potion', name:'Toxicologist', customImg:'img/blitz/items/Splash_Potion_of_Poison.png'}, {id:'chest', name:'Donkeytamer', customImg:'img/blitz/chest.png'},
            {id:'wooden_sword', name:'Rogue'}, {id:'potion', name:'Warlock', customImg:'img/blitz/items/Splash_Potion_of_Harming.png'}, {id:'slime_ball', name:'Slimey Slime'},
            {id:'ghast_spawn_egg',name:'Jockey'}, {id:'golden_apple', name:'Golem'}, {id:'oak_boat', name:'Viking'}, {id:'iron_pickaxe', name:'Speleologist'},
            {id:'wither_skeleton_skull',name:'Shadow Knight',customImg:'img/blitz/wither_skeleton_skull.png'}, {id:'cake', name:'Baker'},
            {id:'golden_sword', name:'Knight'}, {id:'cooked_porkchop', name:'Pigman'}, {id:'potion', name:'Guardian', customImg:'img/blitz/items/Potion_of_Fire_Resistance.png'},
            {id:'feather', name:'Phoenix'}, {id:'iron_chestplate', name:'Paladin'}, {id:'rotten_flesh', name:'Necromancer'},
            {id:'potion', name:'Scout', customImg:'img/blitz/items/Potion_of_Swiftness.png'}, {id:'grass', name:'Hunter', customImg:'img/blitz/items/Grass.png'}, {id:'stone_sword', name:'Warrior'},
            {id:'minecart', name:'Hype Train'}, {id:'fishing_rod', name:'Fisherman'}, {id:'milk_bucket', name:'Milkman'},
            {id:'cactus', name:'Florist', customImg:'img/blitz/cactus.png'}, {id:'diamond_boots', name:'Diver'}, {id:'spider_spawn_egg', name:'Arachnologist'},
            {id:'blaze_rod', name:'Blaze'}, {id:'bone', name:'Wolftamer'}, {id:'experience_bottle', name:'Tim'},
            {id:'snowball', name:'Snowman'}, {id:'stick', name:'Rambo'}, {id:'egg', name:'Farmer'}, {id:'leather_chestplate', name:'Armorer', customImg:'img/blitz/leather_armor/armorer_leather_chestplate.png'},
            {id:'tnt', name:'Creepertamer', customImg:'img/blitz/tnt.png'}
        ];

        const BASE_ARMOUR_MAP = {
            'leather_helmet': 1, 'leather_chestplate': 3, 'leather_leggings': 2, 'leather_boots': 1,
            'golden_helmet': 2, 'golden_chestplate': 5, 'golden_leggings': 3, 'golden_boots': 1,
            'chainmail_helmet': 2, 'chainmail_chestplate': 5, 'chainmail_leggings': 4, 'chainmail_boots': 1,
            'iron_helmet': 2, 'iron_chestplate': 6, 'iron_leggings': 5, 'iron_boots': 2,
            'diamond_helmet': 3, 'diamond_chestplate': 8, 'diamond_leggings': 6, 'diamond_boots': 3,
            'wither_skeleton_skull': 0, 'shark': 0
        };

        let currentActiveTier = 'X';
        // A player's own kit levels (api blitzKits: 0 = not unlocked, 1-10 = I-X, 11 = Prestige II), for the "<name>'s kits" view.
        let playerKits = null, playerName = null;
        const kitKey = (n) => n.toLowerCase().replace(/\s+/g, '');

        document.addEventListener('keydown', (e) => {
            const activeTag = document.activeElement ? document.activeElement.tagName : '';
            if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
            if (document.getElementById('tab-protection')?.hidden) return;
            if (e.key === '1') setMatrixTier('X');
            if (e.key === '2') setMatrixTier('P2');
        });

        function extractLineEPF(enchantmentText) { return ArmourCalc.lineEpf(enchantmentText); }

        function getWeaponDamage(item) { return ArmourCalc.weaponDamage(item); }

        function resolveKitAsset(kitName) {
            const match = chestMap.find(c => c && c.name.toLowerCase() === kitName.toLowerCase());
            if (!match) return 'img/blitz/items/stick.png';
            if (match.customImg) return match.customImg;
            return `img/blitz/items/${match.id}.png`;
        }

        function resolveItemAssetPath(piece, kitName) {
            if (!piece) return '';
            if (piece.id.startsWith('leather_')) {
                let safeKey = kitName.toLowerCase().replace(/\s+/g, '');
                return `img/blitz/leather_armor/${safeKey}_${piece.id}.png`;
            }
            if (piece.customImg) return piece.customImg;
            // Heads/skulls live outside img/blitz/items, so the glint mask needs the real sprite path
            if (piece.id === 'shark' || piece.id === 'player_head') return 'img/blitz/shark.png';
            if (piece.id === 'wither_skeleton_skull') return 'img/blitz/wither_skeleton_skull.png';
            return `img/blitz/items/${piece.id}.png`;
        }

        // One gear slot (mc-engine.js: shared tooltip, compositor-only glint, delegated image fallback).
        function buildSlotHtml(piece, kitName) {
            if (!piece) return '';
            const src = resolveItemAssetPath(piece, kitName);
            const head = /\/(shark|wither_skeleton_skull)\.png$/.test(src);
            return MCEngine.makeSlotHtml({ id: piece.id, name: piece.name, rarity: piece.rarity || 'common', lines: piece.lines || [], enchanted: !!(piece.enchanted || piece.id === 'fishing_rod') },
                src, null, { cls: head ? 'mini-slot mc-head' : 'mini-slot' });
        }

        function calculateProtectionLeaderboard() {
            const rowOutputContainer = document.getElementById('matrix-rows');
            
            try {
                if (!window.KIT_DATABASE) {
                    rowOutputContainer.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 40px !important;">Loading kit database...</td></tr>';
                    return;
                }

                const calculatedMatrix = [];
                const mine = currentActiveTier === 'ME' && playerKits;
                let locked = 0;
                const chosenDamageModel = parseFloat(document.getElementById('weapon-profile-select').value);
                const isMaxBlitzSimulated = document.getElementById('max-blitz-toggle').checked;

                for (const [kitName, levelConfigurations] of Object.entries(window.KIT_DATABASE)) {
                    if (kitName === 'Rambo') continue;
                    let targetTierIndex = currentActiveTier === 'P2' ? 10 : 9;
                    if (mine) {
                        const lv = playerKits[kitKey(kitName)] || 0;
                        if (lv < 1) { locked++; continue; }
                        targetTierIndex = Math.min(10, lv - 1);
                    }
                    const levelData = levelConfigurations[targetTierIndex];
                    if (!levelData) continue;

                    let helmet = levelData.armour.helmet ? { ...levelData.armour.helmet } : null;
                    let chestplate = levelData.armour.chestplate ? { ...levelData.armour.chestplate } : null;
                    let leggings = levelData.armour.leggings ? { ...levelData.armour.leggings } : null;
                    let boots = levelData.armour.boots ? { ...levelData.armour.boots } : null;
                    
                    let loadoutWeapons = levelData.hotbar.filter(item => item && (
                        item.id.includes('sword') || item.id.includes('axe') || item.id.includes('bow') || 
                        item.id.includes('shovel') || item.id.includes('spade') ||
                        item.id === 'stick' || item.id === 'ghast_tear' || item.id === 'bone' || item.id === 'poppy' || item.id === 'fishing_rod'
                    ));
                    
                    let bestWeapon = loadoutWeapons[0] || null;
                    let bestWeaponDmg = getWeaponDamage(bestWeapon);
                    
                    for (const w of loadoutWeapons) {
                        const dmg = getWeaponDamage(w);
                        if (dmg > bestWeaponDmg) {
                            bestWeapon = w;
                            bestWeaponDmg = dmg;
                        }
                    }

                    if (isMaxBlitzSimulated) {
                        ({ helmet, chestplate, leggings, boots } =
                            ArmourCalc.applyMaxBlitzLoot({ helmet, chestplate, leggings, boots }));

                        if (bestWeaponDmg < ArmourCalc.IRON_SWORD_DAMAGE) {
                            bestWeapon = ArmourCalc.lootWeapon();
                        }
                    }

                    // 1.8 armour + the average Protection roll (kits.js ArmourCalc)
                    const calc = ArmourCalc.protectionPercent({ helmet, chestplate, leggings, boots });
                    const absoluteFinalDamage = chosenDamageModel * calc.damageMultiplier;
                    const finalProtectionPercentage = calc.percent;
                    const bonusHp = ArmourCalc.bonusHealth(levelData);   // a Health Boost potion in the kit, e.g. +4 HP
                    const survivalHitsToKill = (20.0 + bonusHp) / absoluteFinalDamage;

                    calculatedMatrix.push({
                        name: kitName,
                        helmet, chestplate, leggings, boots,
                        primaryWeapon: bestWeapon,
                        protectionRatio: finalProtectionPercentage,
                        hitsToKill: survivalHitsToKill,
                        bonusHp,
                        tierIndex: targetTierIndex
                    });
                }

                calculatedMatrix.sort((a, b) => b.protectionRatio - a.protectionRatio);

                let rowHtmlMarkup = '';
                calculatedMatrix.forEach((entry, index) => {
                    const rankClassIndex = index === 0 ? 'rank-1' : index === 1 ? 'rank-2' : index === 2 ? 'rank-3' : '';
                    const P2_STARS = ' <img src="img/blitz/star_texture.png" class="tt-p2-star" alt="*"><img src="img/blitz/star_texture.png" class="tt-p2-star" alt="*">';
                    const displayTierSuffix = entry.tierIndex === 10 ? P2_STARS : ' ' + ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][entry.tierIndex];
                    
                    let slotsFlexHtml = '<div class="gear-flex">';
                    slotsFlexHtml += buildSlotHtml(entry.primaryWeapon, entry.name);
                    [entry.helmet, entry.chestplate, entry.leggings, entry.boots].forEach(piece => {
                        slotsFlexHtml += buildSlotHtml(piece, entry.name);
                    });
                    slotsFlexHtml += '</div>';

                    const rowAction = `onclick="window.location.href='blitz.html?kit=${entry.name.toLowerCase().replace(/\s+/g, '-')}${playerName && mine ? `&player=${encodeURIComponent(playerName)}` : ''}'" style="cursor: pointer;"`;

                    rowHtmlMarkup += `
                        <tr class="player-row" ${rowAction}>
                            <td style="text-align: center;"><span class="rank ${rankClassIndex}">${index + 1}</span></td>
                            <td>
                                <div class="kit-row-meta">
                                    <div class="kit-icon-frame">
                                        <img src="${resolveKitAsset(entry.name)}" alt="${entry.name}">
                                    </div>
                                    <div>
                                        <div class="kit-txt-name">${entry.name}${displayTierSuffix}${entry.bonusHp ? ` <span title="Health Boost: +${entry.bonusHp / 2} hearts (counted in hits to kill)" style="font-size:12px;color:var(--red);">+${entry.bonusHp / 2}♥</span>` : ''}</div>
                                    </div>
                                </div>
                            </td>
                            <td>${slotsFlexHtml}</td>
                            <td style="text-align: right; font-weight: 600; color: var(--text); font-family: var(--font-num);">${entry.protectionRatio === 0 ? "0.0%" : entry.protectionRatio.toFixed(1) + "%"}</td>
                            <td style="text-align: right; font-weight: 600; color: var(--accent); font-family: var(--font-num);">${entry.hitsToKill.toFixed(1)}</td>
                        </tr>
                    `;
                });

                if (mine && !calculatedMatrix.length) rowHtmlMarkup = `<tr><td colspan="5" style="text-align: center; padding: 40px !important;">${playerName} hasn't unlocked any kits yet.</td></tr>`;
                rowOutputContainer.innerHTML = rowHtmlMarkup;
                const note = document.getElementById('kitlb-note');
                if (note) {
                    note.hidden = !mine;
                    if (mine) note.textContent = `${playerName}'s kits at the levels they own` + (locked ? ` (${locked} not unlocked yet)` : '') + '. Rambo levels with XP, so it is left out.';
                }
                
            } catch (error) {
                rowOutputContainer.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--red); padding: 40px !important;">Engine Error: ${error.message}</td></tr>`;
            }
        }

        function setMatrixTier(tierSelected) {
            if (tierSelected === 'ME' && !playerKits) tierSelected = 'X';
            currentActiveTier = tierSelected;
            document.getElementById('tier-x-btn').classList.toggle('active', tierSelected === 'X');
            document.getElementById('tier-p2-btn').classList.toggle('active', tierSelected === 'P2');
            document.getElementById('tier-me-btn')?.classList.toggle('active', tierSelected === 'ME');
            calculateProtectionLeaderboard();
        }

        // Load a player's kit levels and switch to their kits.
        async function loadPlayer(name) {
            name = String(name || '').trim();
            const err = document.getElementById('kitlb-player-msg');
            if (!name) return;
            if (playerName && name.toLowerCase() === playerName.toLowerCase() && playerKits) return setMatrixTier('ME');
            if (err) { err.textContent = 'Loading kits...'; err.style.color = 'var(--text-3)'; }
            try {
                const d = await LitAPI.player(name);
                const kits = {};
                Object.entries(d.blitzKits || {}).forEach(([k, v]) => { kits[kitKey(k)] = v; });
                playerKits = kits; playerName = d.username || name;
                const inp = document.getElementById('kitlb-player-input');
                if (inp) inp.value = playerName;
                const btn = document.getElementById('tier-me-btn');
                if (btn) { btn.hidden = false; btn.textContent = `${playerName}'s kits`; }
                if (err) err.textContent = '';
                setMatrixTier('ME');
            } catch (e) {
                if (err) { err.textContent = e.message || 'Player not found'; err.style.color = 'var(--red)'; }
            }
        }

        let started = false;
        function start(name) {
            if (!started) {
                started = true;
                const inp = document.getElementById('kitlb-player-input');
                if (inp) inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') loadPlayer(inp.value); });
                calculateProtectionLeaderboard();
            }
            if (name) loadPlayer(name);
        }
        window.setMatrixTier = setMatrixTier;
        window.calculateProtectionLeaderboard = calculateProtectionLeaderboard;
        window.KitLB = { start, loadPlayer, loaded: () => playerName };
})();
    
