import mysql from 'mysql2/promise'

let pool
function getPool() {
  if (!pool) pool = mysql.createPool({ uri: process.env.DATABASE_URL, connectionLimit: 4, waitForConnections: true, connectTimeout: 3000, timezone: 'Z' })
  return pool
}

const cleanJson = value => JSON.stringify(value ?? {})

export async function getPlayerSave(userId) {
  const [saveRows] = await getPool().query('SELECT save_json, revision, updated_at FROM player_saves WHERE user_id = ? LIMIT 1', [userId])
  const [recordRows] = await getPool().query('SELECT mode, score, duration_ms AS durationMs, won, kills, record_json AS record, created_at AS createdAt FROM player_game_records WHERE user_id = ? ORDER BY id DESC LIMIT 50', [userId])
  const row = saveRows[0]
  return {
    save: row ? (typeof row.save_json === 'string' ? JSON.parse(row.save_json) : row.save_json) : null,
    revision: row?.revision ?? 0,
    updatedAt: row?.updated_at ?? null,
    records: recordRows.map(record => ({ ...record, record: typeof record.record === 'string' ? JSON.parse(record.record) : record.record })),
  }
}

export async function savePlayerSave(userId, save, record) {
  const db = getPool()
  const connection = await db.getConnection()
  try {
    await connection.beginTransaction()
    await connection.query(`INSERT INTO player_saves (user_id, save_json, revision) VALUES (?, ?, 1)
      ON DUPLICATE KEY UPDATE save_json = VALUES(save_json), revision = revision + 1`, [userId, cleanJson(save)])
    if (record) {
      await connection.query(`INSERT INTO player_game_records (user_id, mode, score, duration_ms, won, kills, record_json)
        VALUES (?, ?, ?, ?, ?, ?, ?)`, [userId, record.mode, record.score, record.durationMs, record.won ? 1 : 0, record.kills, cleanJson(record)])
    }
    await connection.commit()
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
  return getPlayerSave(userId)
}

const userSummary = row => ({ id: row.id, name: row.name || `Oyuncu #${row.id}` })

export async function getSocial(userId) {
  const db = getPool()
  const [friends] = await db.query(`SELECT u.id, u.name FROM player_friends f JOIN users u ON u.id = f.friend_id WHERE f.user_id = ? ORDER BY u.name`, [userId])
  const [requests] = await db.query(`SELECT r.id, r.requester_id AS requesterId, u.name AS requesterName, r.created_at AS createdAt FROM player_friend_requests r JOIN users u ON u.id = r.requester_id WHERE r.recipient_id = ? AND r.status = 'pending' ORDER BY r.created_at DESC`, [userId])
  const [outgoing] = await db.query(`SELECT r.id, r.recipient_id AS recipientId, u.name AS recipientName, r.created_at AS createdAt FROM player_friend_requests r JOIN users u ON u.id = r.recipient_id WHERE r.requester_id = ? AND r.status = 'pending' ORDER BY r.created_at DESC`, [userId])
  const [partyRows] = await db.query(`SELECT p.id, p.party_code AS partyCode, p.leader_id AS leaderId, p.status FROM player_party_members m JOIN player_parties p ON p.id = m.party_id WHERE m.user_id = ? AND p.status = 'active' LIMIT 1`, [userId])
  const party = partyRows[0] || null
  let members = []
  if (party) {
    const [memberRows] = await db.query(`SELECT u.id, u.name, m.role FROM player_party_members m JOIN users u ON u.id = m.user_id WHERE m.party_id = ? ORDER BY m.role DESC, u.name`, [party.id])
    members = memberRows.map(row => ({ ...userSummary(row), role: row.role }))
  }
  const [invites] = await db.query(`SELECT i.id, i.party_id AS partyId, i.inviter_id AS inviterId, u.name AS inviterName, p.party_code AS partyCode FROM player_party_invites i JOIN users u ON u.id = i.inviter_id JOIN player_parties p ON p.id = i.party_id WHERE i.invitee_id = ? AND i.status = 'pending' AND p.status = 'active' ORDER BY i.created_at DESC`, [userId])
  return { friends: friends.map(userSummary), requests, outgoing, party: party ? { ...party, members } : null, invites }
}

export async function sendFriendRequest(userId, targetId) {
  if (userId === targetId) throw new Error('Kendine arkadaşlık isteği gönderemezsin.')
  const db = getPool()
  const [target] = await db.query('SELECT id FROM users WHERE id = ? LIMIT 1', [targetId])
  if (!target.length) throw new Error('Bu oyuncu bulunamadı.')
  const [existing] = await db.query('SELECT 1 FROM player_friends WHERE user_id = ? AND friend_id = ? LIMIT 1', [userId, targetId])
  if (existing.length) throw new Error('Bu oyuncu zaten arkadaş listende.')
  await db.query(`INSERT INTO player_friend_requests (requester_id, recipient_id, status) VALUES (?, ?, 'pending') ON DUPLICATE KEY UPDATE status = IF(status = 'declined', 'pending', status), updated_at = CURRENT_TIMESTAMP`, [userId, targetId])
  return getSocial(userId)
}

export async function respondFriendRequest(userId, requestId, accept) {
  const db = getPool()
  const connection = await db.getConnection()
  try {
    await connection.beginTransaction()
    const [rows] = await connection.query(`SELECT requester_id AS requesterId FROM player_friend_requests WHERE id = ? AND recipient_id = ? AND status = 'pending' FOR UPDATE`, [requestId, userId])
    if (!rows.length) throw new Error('Arkadaşlık isteği artık geçerli değil.')
    const { requesterId } = rows[0]
    await connection.query('UPDATE player_friend_requests SET status = ? WHERE id = ?', [accept ? 'accepted' : 'declined', requestId])
    if (accept) await connection.query('INSERT IGNORE INTO player_friends (user_id, friend_id) VALUES (?, ?), (?, ?)', [userId, requesterId, requesterId, userId])
    await connection.commit()
  } catch (error) { await connection.rollback(); throw error } finally { connection.release() }
  return getSocial(userId)
}

const partyCode = () => Math.random().toString(36).slice(2, 8).toUpperCase()

export async function createParty(userId) {
  const db = getPool()
  const [active] = await db.query(`SELECT p.id FROM player_party_members m JOIN player_parties p ON p.id = m.party_id WHERE m.user_id = ? AND p.status = 'active' LIMIT 1`, [userId])
  if (active.length) return getSocial(userId)
  let code = partyCode()
  for (let i = 0; i < 3; i++) {
    try {
      const [result] = await db.query('INSERT INTO player_parties (leader_id, party_code) VALUES (?, ?)', [userId, code])
      await db.query("INSERT INTO player_party_members (party_id, user_id, role) VALUES (?, ?, 'leader')", [result.insertId, userId])
      return getSocial(userId)
    } catch (error) {
      if (error?.code !== 'ER_DUP_ENTRY') throw error
      code = partyCode()
    }
  }
  throw new Error('Parti kodu oluşturulamadı.')
}

export async function leaveParty(userId) {
  const db = getPool()
  const [rows] = await db.query(`SELECT p.id, p.leader_id AS leaderId FROM player_party_members m JOIN player_parties p ON p.id = m.party_id WHERE m.user_id = ? AND p.status = 'active' LIMIT 1`, [userId])
  if (!rows.length) return getSocial(userId)
  const party = rows[0]
  await db.query('DELETE FROM player_party_members WHERE party_id = ? AND user_id = ?', [party.id, userId])
  if (party.leaderId === userId) await db.query("UPDATE player_parties SET status = 'closed' WHERE id = ?", [party.id])
  return getSocial(userId)
}

export async function inviteToParty(userId, targetId) {
  const db = getPool()
  const [partyRows] = await db.query(`SELECT p.id FROM player_party_members m JOIN player_parties p ON p.id = m.party_id WHERE m.user_id = ? AND p.status = 'active' LIMIT 1`, [userId])
  if (!partyRows.length) throw new Error('Önce bir parti kurmalısın.')
  const [friendRows] = await db.query('SELECT 1 FROM player_friends WHERE user_id = ? AND friend_id = ? LIMIT 1', [userId, targetId])
  if (!friendRows.length) throw new Error('Partiye yalnızca arkadaşlarını davet edebilirsin.')
  await db.query(`INSERT INTO player_party_invites (party_id, inviter_id, invitee_id, status) VALUES (?, ?, ?, 'pending') ON DUPLICATE KEY UPDATE status = 'pending', inviter_id = ?`, [partyRows[0].id, userId, targetId, userId])
  return getSocial(userId)
}

export async function respondPartyInvite(userId, inviteId, accept) {
  const db = getPool()
  const connection = await db.getConnection()
  try {
    await connection.beginTransaction()
    const [rows] = await connection.query(`SELECT i.party_id AS partyId FROM player_party_invites i JOIN player_parties p ON p.id = i.party_id WHERE i.id = ? AND i.invitee_id = ? AND i.status = 'pending' AND p.status = 'active' FOR UPDATE`, [inviteId, userId])
    if (!rows.length) throw new Error('Parti daveti artık geçerli değil.')
    await connection.query('UPDATE player_party_invites SET status = ? WHERE id = ?', [accept ? 'accepted' : 'declined', inviteId])
    if (accept) {
      await connection.query(`DELETE m FROM player_party_members m JOIN player_parties p ON p.id = m.party_id WHERE m.user_id = ? AND p.status = 'active'`, [userId])
      await connection.query("INSERT IGNORE INTO player_party_members (party_id, user_id, role) VALUES (?, ?, 'member')", [rows[0].partyId, userId])
    }
    await connection.commit()
  } catch (error) { await connection.rollback(); throw error } finally { connection.release() }
  return getSocial(userId)
}
