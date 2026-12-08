import { ManusAuth, type ManusSession } from '../../manus-auth.js'
import { createLeaderboardClient, type Leaderboard, type RunTicket } from '../../leaderboard.js'
import type { RunSummary, GameMode } from '../game/game'
import type { MatchState } from '../game/rules'
import { SaveStore, parseSave, type AvatarId, type BadgeId, type GameRecord } from '../engine/save'

const BOARDS = {
  onslaught: { boardId: 'onslaught-v1', label: 'ÇELİK CEPHE' },
  fogfront: { boardId: 'fogfront-v1', label: 'SİS HATTI' },
  deathmatch: { boardId: 'deathmatch-v1', label: 'ÖLÜM MAÇI' },
} as const
const LIST_SIZE = 5
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const fmt = (n: number) => n.toLocaleString('tr-TR')
type BoardKey = keyof typeof BOARDS
type BoardState = { board: Leaderboard | null; error: string }
type SocialState = {
  friends: Array<{ id: number; name: string }>
  requests: Array<{ id: number; requesterId: number; requesterName: string }>
  outgoing: Array<{ id: number; recipientId: number; recipientName: string }>
  party: { partyCode: string; leaderId: number; members: Array<{ id: number; name: string; role: string }> } | null
  invites: Array<{ id: number; inviterName: string; partyCode: string }>
}
const AVATARS: Record<AvatarId, { label: string; mark: string }> = {
  ember: { label: 'KOR', mark: 'IR' },
  ghost: { label: 'HAYAL', mark: 'GH' },
  vanguard: { label: 'ÖNCÜ', mark: 'VG' },
  rift: { label: 'YARIK', mark: 'RX' },
  signal: { label: 'SİNYAL', mark: 'N7' },
}
const BADGES: Record<BadgeId, { label: string; short: string }> = {
  scout: { label: 'KEŞİFÇİ', short: 'KŞF' },
  sentinel: { label: 'NÖBETÇİ', short: 'NÖB' },
  foghunter: { label: 'SİS AVCISI', short: 'SİS' },
  survivor: { label: 'HAYATTA KALAN', short: 'HK' },
  elite: { label: 'ELİT BİRLİK', short: 'ELT' },
}

/** Account-backed profile and casual global rankings. All modes remain playable offline. */
export class Online {
  private readonly clients = Object.fromEntries(Object.entries(BOARDS).map(([key, cfg]) => [key, createLeaderboardClient({ identity: 'account', boardId: cfg.boardId, rulesVersion: 'v1', auth: ManusAuth })])) as Record<BoardKey, ReturnType<typeof createLeaderboardClient>>
  private session: ManusSession | null = null
  private readonly states: Record<BoardKey, BoardState> = { onslaught: { board: null, error: '' }, fogfront: { board: null, error: '' }, deathmatch: { board: null, error: '' } }
  private readonly tickets = new Map<BoardKey, RunTicket>()
  private resultStatus = ''
  private readonly panel: HTMLElement
  private readonly result: HTMLElement
  private readonly save: SaveStore
  private syncing = false
  private social: SocialState | null = null
  private profileTrigger: HTMLButtonElement | null = null

  constructor(root: HTMLElement, save: SaveStore) {
    this.save = save
    this.panel = document.createElement('aside')
    this.panel.className = 'online-panel'
    this.result = document.createElement('div')
    this.result.className = 'online-result'
    root.append(this.panel, this.result)
    const titleMenu = root.querySelector<HTMLElement>('.screen-title .menu')
    if (titleMenu) {
      this.profileTrigger = document.createElement('button')
      this.profileTrigger.type = 'button'
      this.profileTrigger.className = 'btn profile-trigger'
      this.profileTrigger.innerHTML = '<span>KOMUTA PROFİLİ</span><small>ARKADAŞLAR · PARTİ · KAYIT</small>'
      this.profileTrigger.setAttribute('aria-expanded', 'false')
      this.profileTrigger.addEventListener('click', () => this.togglePanel(true))
      titleMenu.append(this.profileTrigger)
    }
    this.panel.addEventListener('click', e => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')
      if (!btn) return
      if (btn.dataset.act === 'login') void this.login()
      else if (btn.dataset.act === 'logout') void this.logout()
      else if (btn.dataset.act === 'close-profile') this.togglePanel(false)
      else if (btn.dataset.act === 'refresh') void this.refresh()
      else if (btn.dataset.act === 'avatar' && btn.dataset.value) void this.customize('avatar', btn.dataset.value as AvatarId)
      else if (btn.dataset.act === 'badge' && btn.dataset.value) void this.customize('badge', btn.dataset.value as BadgeId)
      else if (btn.dataset.act === 'add-friend') void this.addFriend()
      else if (btn.dataset.act === 'respond-friend') void this.respondFriend(Number(btn.dataset.id), btn.dataset.accept === 'true')
      else if (btn.dataset.act === 'create-party') void this.partyAction('createParty')
      else if (btn.dataset.act === 'leave-party') void this.partyAction('leaveParty')
      else if (btn.dataset.act === 'invite-party') void this.inviteParty(btn.dataset.id ? Number(btn.dataset.id) : undefined)
      else if (btn.dataset.act === 'respond-party') void this.respondParty(Number(btn.dataset.id), btn.dataset.accept === 'true')
    })
    window.addEventListener('manus-auth-change', e => { this.session = (e as CustomEvent<ManusSession>).detail; this.render(); void this.refresh(); void this.syncAccount() })
    this.render()
    void ManusAuth.prepare().then(s => { this.session = s; this.render(); void this.syncAccount() }).catch(() => this.render())
    void this.refresh()
  }

  get signedIn(): boolean { return this.session?.status === 'authenticated' }
  private togglePanel(open: boolean): void { this.panel.classList.toggle('open', open); this.profileTrigger?.classList.toggle('active', open); this.profileTrigger?.setAttribute('aria-expanded', String(open)) }
  private async login(): Promise<void> { try { await ManusAuth.login() } catch (err) { this.setResult(`Giriş başlatılamadı: ${(err as Error)?.message ?? 'bilinmeyen hata'}`) } }
  private async logout(): Promise<void> { try { this.session = await ManusAuth.logout() } catch { /* auth event will repair view */ } this.tickets.clear(); this.render(); void this.refresh() }
  private async refreshSocial(): Promise<void> { if (!this.signedIn) { this.social = null; return } try { this.social = await ManusAuth.query<SocialState>('game.player.social') } catch { this.social = null } }
  private socialInput(): HTMLInputElement | null { return this.panel.querySelector<HTMLInputElement>('[data-social-id]') }
  private async addFriend(): Promise<void> { const targetId = Number(this.socialInput()?.value); if (!Number.isInteger(targetId) || targetId < 1) return this.setResult('Geçerli bir oyuncu ID’si gir.'); try { this.social = await ManusAuth.mutate<SocialState>('game.player.addFriend', { targetId }); this.setResult('Arkadaşlık isteği gönderildi.'); this.render() } catch (error) { this.setResult(`İstek gönderilemedi: ${(error as Error)?.message ?? 'oyuncu bulunamadı'}`) } }
  private async respondFriend(requestId: number, accept: boolean): Promise<void> { try { this.social = await ManusAuth.mutate<SocialState>('game.player.respondFriend', { requestId, accept }); this.setResult(accept ? 'Yeni arkadaş eklendi.' : 'İstek reddedildi.'); this.render() } catch { this.setResult('Arkadaşlık isteği güncellenemedi.') } }
  private async partyAction(action: 'createParty' | 'leaveParty'): Promise<void> { try { this.social = await ManusAuth.mutate<SocialState>(`game.player.${action}`); this.setResult(action === 'createParty' ? 'Parti kuruldu. Arkadaşlarını davet edebilirsin.' : 'Partiden ayrıldın.'); this.render() } catch { this.setResult('Parti işlemi tamamlanamadı.') } }
  private async inviteParty(selectedId?: number): Promise<void> { const targetId = selectedId ?? Number(this.socialInput()?.value); if (!Number.isInteger(targetId) || targetId < 1) return this.setResult('Davet için geçerli bir oyuncu ID’si gir.'); try { this.social = await ManusAuth.mutate<SocialState>('game.player.inviteToParty', { targetId }); this.setResult('Parti daveti gönderildi.'); this.render() } catch (error) { this.setResult(`Davet gönderilemedi: ${(error as Error)?.message ?? 'arkadaşını kontrol et'}`) } }
  private async respondParty(inviteId: number, accept: boolean): Promise<void> { try { this.social = await ManusAuth.mutate<SocialState>('game.player.respondPartyInvite', { inviteId, accept }); this.setResult(accept ? 'Partiye katıldın.' : 'Parti daveti reddedildi.'); this.render() } catch { this.setResult('Parti daveti güncellenemedi.') } }

  private async customize(kind: 'avatar' | 'badge', value: AvatarId | BadgeId): Promise<void> {
    this.save.update(kind === 'avatar' ? { avatar: value as AvatarId } : { badge: value as BadgeId })
    this.render()
    if (this.signedIn) {
      this.setResult('Profil görünüşü buluta kaydediliyor…')
      try { await this.pushSave(); this.setResult('Avatar ve rozet bulut profiline kaydedildi.') }
      catch { this.setResult('Seçim bu cihazda kaydedildi; bulut senkronu yeniden denenecek.') }
    }
  }

  private async syncAccount(): Promise<void> {
    if (!this.signedIn || this.syncing) return
    this.syncing = true
    try {
      const cloud = await ManusAuth.query<{ save: unknown | null }>('game.player.getSave')
      if (cloud?.save) {
        const remote = parseSave(JSON.stringify(cloud.save))
        const local = this.save.data
        const merged = {
          ...remote,
          leaderboard: [...remote.leaderboard, ...local.leaderboard].sort((a, b) => b.score - a.score || a.seconds - b.seconds || a.at - b.at).slice(0, 10),
          gamesPlayed: Math.max(remote.gamesPlayed, local.gamesPlayed),
          wins: Math.max(remote.wins, local.wins),
          totalKills: Math.max(remote.totalKills, local.totalKills),
          bestScore: Math.max(remote.bestScore, local.bestScore),
          records: [...remote.records, ...local.records].sort((a, b) => b.at - a.at).filter((record, i, all) => all.findIndex(other => other.at === record.at && other.score === record.score) === i).slice(0, 50),
        }
        this.save.update(merged)
      }
      if (!cloud?.save || this.save.data.gamesPlayed > 0 || this.save.data.leaderboard.length > 0) await this.pushSave()
      this.render()
    } catch {
      this.setResult('Hesab sinxronizasiyası hazırda əlçatan deyil; lokal irəliləyiş qorundu.')
    } finally {
      this.syncing = false
    }
  }

  private async pushSave(record?: GameRecord): Promise<void> {
    if (!this.signedIn) return
    await ManusAuth.mutate('game.player.save', { save: JSON.stringify(this.save.data), ...(record ? { record: { mode: record.mode, score: record.score, durationMs: record.durationMs, won: record.won, kills: record.kills } } : {}) })
  }

  async refresh(): Promise<void> {
    await Promise.all((Object.keys(BOARDS) as BoardKey[]).map(async key => {
      const r = await this.clients[key].list(LIST_SIZE)
      if (r.ok) { this.states[key].board = r.value; this.states[key].error = '' }
      else this.states[key].error = 'Tablo şu an kullanılamıyor.'
    }))
    await this.refreshSocial()
    this.render()
  }

  async beginRun(mode: GameMode): Promise<void> {
    const key: BoardKey = mode === 'fogfront' ? 'fogfront' : mode === 'deathmatch' ? 'deathmatch' : 'onslaught'
    this.tickets.delete(key)
    if (!this.signedIn) return
    const r = await this.clients[key].beginRun()
    if (r.ok) this.tickets.set(key, r.value)
  }

  async finishRun(match: MatchState, summary?: RunSummary): Promise<void> {
    const key: BoardKey = summary?.mode === 'onslaught' ? 'onslaught' : match.fragLimit === 15 ? 'fogfront' : 'deathmatch'
    const seconds = summary ? summary.time : match.elapsed
    const score = summary ? summary.score : match.score
    const record: GameRecord = { mode: key, score: Math.max(0, Math.round(score)), durationMs: Math.max(0, Math.round(seconds * 1000)), won: summary ? summary.won : match.phase === 'won', kills: summary ? summary.kills : match.combatants[0]?.kills ?? 0, at: Date.now() }
    this.save.recordGame(record)
    if (match.unranked) {
      if (this.signedIn) await this.pushSave(record).catch(() => undefined)
      return this.setResult('Ayarlı oyun: skor çevrimiçi tabloya gönderilmedi.')
    }
    if (!this.signedIn) return this.setResult('Profilini bağlamak ve skoru göndermek için başlık ekranından Manus ile giriş yap.')
    const ticket = this.tickets.get(key)
    if (!ticket) {
      await this.pushSave(record).catch(() => undefined)
      return this.setResult('Bu tur için çevrimiçi kayıt açılamadı; skor yalnızca bu cihazda saklandı.')
    }
    this.setResult('Skor gönderiliyor…')
    if (!this.signedIn) return this.setResult('Tur cihazda yadda saxlanıldı. Cihazlararası profil üçün Manus ilə giriş et.')
    let r = await this.clients[key].submitRun(ticket, Math.round(score), Math.max(1000, Math.round(seconds * 1000)))
    if (!r.ok) r = await this.clients[key].retryRun(ticket)
    this.tickets.delete(key)
    if (!r.ok) return this.setResult(`Skor gönderilemedi (${esc(r.error)}). Çevrimdışı skorun korundu.`)
    if (r.value.leaderboard.ok) this.states[key].board = r.value.leaderboard.value
    try { await this.pushSave(record) } catch { this.setResult('Skor göndərildi, lakin bulud yaddaşı yenilənmədi; lokal qeyd qorundu.'); return }
    const rank = this.states[key].board?.myRank
    this.setResult(rank ? `${BOARDS[key].label} skoru gönderildi · küresel sıran #${rank.rank}` : `${BOARDS[key].label} skoru gönderildi.`)
    this.render()
  }

  private setResult(text: string): void { this.resultStatus = text; this.result.textContent = text; this.result.classList.toggle('on', !!text) }
  private rankLine(key: BoardKey): string { const rank = this.states[key].board?.myRank; return rank ? `<span class="p-rank">${BOARDS[key].label}: #${rank.rank} · ${fmt(rank.score)}</span>` : '' }
  private avatarButton(id: AvatarId): string { const item = AVATARS[id]; return `<button type="button" class="o-choice o-avatar-choice ${this.save.data.avatar === id ? 'on' : ''}" data-act="avatar" data-value="${id}" title="${item.label}"><i>${item.mark}</i><span>${item.label}</span></button>` }
  private badgeButton(id: BadgeId): string { const item = BADGES[id]; return `<button type="button" class="o-choice o-badge-choice ${this.save.data.badge === id ? 'on' : ''}" data-act="badge" data-value="${id}" title="${item.label}"><i>${item.short}</i><span>${item.label}</span></button>` }
  private cloudRecords(): string {
    const records = this.save.data.records.slice(0, 5)
    if (!records.length) return '<div class="o-empty">Henüz bulut oyun kaydı yok.</div>'
    return records.map(record => `<div class="o-record"><span class="o-record-mark ${record.won ? 'win' : 'loss'}">${record.won ? 'Q' : 'X'}</span><span><b>${BOARDS[record.mode].label}</b><small>${record.kills} məhv · ${Math.round(record.durationMs / 1000)} san</small></span><strong>${fmt(record.score)}</strong></div>`).join('')
  }
  private socialPanel(): string {
    const s = this.social
    if (!s) return '<section class="o-social"><div class="o-card-title">SOSYAL KANAL</div><div class="o-empty">Sosyal kanal yükleniyor…</div></section>'
    const friends = s.friends.length ? s.friends.map(friend => `<li><span><b>${esc(friend.name)}</b><small>ID #${friend.id}</small></span>${s.party ? `<button type="button" data-act="invite-party" data-id="${friend.id}">DAVET</button>` : ''}</li>`).join('') : '<div class="o-empty">Henüz arkadaş yok.</div>'
    const requests = s.requests.length ? s.requests.map(request => `<li><span><b>${esc(request.requesterName)}</b><small>ID #${request.requesterId}</small></span><span class="o-social-actions"><button type="button" data-act="respond-friend" data-id="${request.id}" data-accept="true">KABUL</button><button type="button" data-act="respond-friend" data-id="${request.id}" data-accept="false">RED</button></span></li>`).join('') : ''
    const invites = s.invites.length ? s.invites.map(invite => `<li><span><b>${esc(invite.inviterName)}</b><small>PARTİ #${esc(invite.partyCode)}</small></span><span class="o-social-actions"><button type="button" data-act="respond-party" data-id="${invite.id}" data-accept="true">KATIL</button><button type="button" data-act="respond-party" data-id="${invite.id}" data-accept="false">RED</button></span></li>`).join('') : ''
    const party = s.party
      ? `<div class="o-party-active"><div><small>AKTİF PARTİ</small><b>#${esc(s.party.partyCode)}</b></div><button type="button" data-act="leave-party">AYRIL</button><div class="o-party-members">${s.party.members.map(member => `<span>${esc(member.name)}${member.role === 'leader' ? ' ★' : ''}</span>`).join('')}</div></div>`
      : `<button type="button" class="o-social-primary" data-act="create-party">+ PARTİ KUR</button>`
    return `<section class="o-social"><div class="o-card-title">SOSYAL KANAL <small>ARKADAŞLAR · PARTİ</small></div><div class="o-social-add"><input data-social-id type="number" min="1" placeholder="Oyuncu ID #"><button type="button" data-act="add-friend">ARKADAŞ EKLE</button>${s.party ? '<button type="button" data-act="invite-party">PARTİYE DAVET</button>' : ''}</div>${requests ? `<div class="o-social-block"><label>GELEN İSTEKLER</label><ul>${requests}</ul></div>` : ''}<div class="o-social-block"><label>ARKADAŞ LİSTESİ · ${s.friends.length}</label><ul>${friends}</ul></div>${invites ? `<div class="o-social-block"><label>PARTİ DAVETLERİ</label><ul>${invites}</ul></div>` : ''}<div class="o-social-party">${party}</div></section>`
  }

  private render(): void {
    const user = this.session?.status === 'authenticated' ? this.session.user : null
    const leaderRows = (Object.keys(BOARDS) as BoardKey[]).map(key => {
      const state = this.states[key]
      const rows = (state.board?.entries ?? []).map(e => `<li class="${state.board?.myRank?.rank === e.rank && user ? 'me' : ''}"><span class="rk">${e.rank}</span><span class="nm">${esc(e.displayName || 'Adsız')}</span><span class="sc">${fmt(e.score)}</span></li>`).join('')
      return `<section class="o-board"><div class="o-board-title">${BOARDS[key].label}</div>${rows ? `<ol class="o-list">${rows}</ol>` : `<div class="o-empty">${state.error || 'Henüz skor yok.'}</div>`}</section>`
    }).join('')
    const profileStats = `<div class="o-statline"><span><b>${this.save.data.gamesPlayed}</b><small>TUR</small></span><span><b>${this.save.data.wins}</b><small>QƏLƏBƏ</small></span><span><b>${this.save.data.totalKills}</b><small>MƏHV</small></span><span><b>${fmt(this.save.data.bestScore)}</b><small>ƏN YAXŞI</small></span></div>`
    const who = user
      ? `<div class="o-profile"><div class="o-avatar o-avatar-${this.save.data.avatar}"><b>${AVATARS[this.save.data.avatar].mark}</b><em>${BADGES[this.save.data.badge].short}</em></div><div><small>OYUNCU PROFİLİ</small><b>${esc(user.name || 'Savaşçı')}</b><span>ID #${user.id} · ${BADGES[this.save.data.badge].label}</span></div><button type="button" data-act="logout" data-nav>ÇIKIŞ</button></div>${profileStats}<div class="o-ranks">${this.rankLine('onslaught')}${this.rankLine('fogfront')}${this.rankLine('deathmatch')}</div><div class="o-custom"><div class="o-section-label">AVATAR</div><div class="o-choices">${(Object.keys(AVATARS) as AvatarId[]).map(id => this.avatarButton(id)).join('')}</div><div class="o-section-label">ROZET</div><div class="o-choices badges">${(Object.keys(BADGES) as BadgeId[]).map(id => this.badgeButton(id)).join('')}</div></div><div class="o-cloud">● BULUT PROFİLİ SİNXRONLANDI · ${this.save.data.records.length} OYUN QEYDİ</div>${this.socialPanel()}`
      : `<button type="button" class="o-login" data-act="login" data-nav>MANUS İLE GİRİŞ YAP</button><div class="o-hint">Profil bağlamak skorlarını cihazlar arasında taşır ve üç modun küresel tablolarına katılmanı sağlar.</div>`
    this.panel.innerHTML = `<div class="o-head"><span>KOMUTA PROFİLİ</span><span class="o-head-actions"><button type="button" data-act="refresh" data-nav aria-label="Yenile">⟳</button><button type="button" data-act="close-profile" data-nav aria-label="Kapat">×</button></span></div>${who}<div class="o-data-grid"><section class="o-data-card"><div class="o-card-title">KÜRESEL SKOR TABLOSU</div><div class="o-boards">${leaderRows}</div></section><section class="o-data-card"><div class="o-card-title">BULUT OYUN KAYITLARI</div><div class="o-records">${this.cloudRecords()}</div></section></div>`
    if (this.resultStatus) this.result.textContent = this.resultStatus
  }
}
