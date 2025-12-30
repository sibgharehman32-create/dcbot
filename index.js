const {
  Client,
  GatewayIntentBits,
  AuditLogEvent,
  PermissionsBitField
} = require("discord.js");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildBans
  ]
});

/* ===== CONFIG ===== */
const TOKEN = "PUT_YOUR_BOT_TOKEN_HERE";

const WHITELIST = [
  "YOUR_USER_ID", // Owner
];

const LIMITS = {
  CHANNEL_DELETE: 3,
  ROLE_DELETE: 3,
  MEMBER_BAN: 2,
  MEMBER_KICK: 3
};

const actionCounter = new Map();

/* ===== HELPER ===== */
function track(userId, action) {
  if (!actionCounter.has(userId)) {
    actionCounter.set(userId, {});
  }

  const data = actionCounter.get(userId);
  data[action] = (data[action] || 0) + 1;

  setTimeout(() => {
    if (data[action]) data[action]--;
  }, 10000);

  return data[action];
}

async function punish(guild, userId, reason) {
  if (WHITELIST.includes(userId)) return;

  const member = await guild.members.fetch(userId).catch(() => null);
  if (!member) return;

  if (member.permissions.has(PermissionsBitField.Flags.Administrator)) {
    await member.roles.set([]).catch(() => {});
  }

  await member.ban({ reason }).catch(() => {});
}

/* ===== EVENTS ===== */

client.on("channelDelete", async channel => {
  const logs = await channel.guild.fetchAuditLogs({
    type: AuditLogEvent.ChannelDelete,
    limit: 1
  });

  const entry = logs.entries.first();
  if (!entry) return;

  const count = track(entry.executor.id, "CHANNEL_DELETE");
  if (count >= LIMITS.CHANNEL_DELETE) {
    punish(channel.guild, entry.executor.id, "Mass Channel Deletion (Nuker)");
  }
});

client.on("roleDelete", async role => {
  const logs = await role.guild.fetchAuditLogs({
    type: AuditLogEvent.RoleDelete,
    limit: 1
  });

  const entry = logs.entries.first();
  if (!entry) return;

  const count = track(entry.executor.id, "ROLE_DELETE");
  if (count >= LIMITS.ROLE_DELETE) {
    punish(role.guild, entry.executor.id, "Mass Role Deletion (Nuker)");
  }
});

client.on("guildBanAdd", async ban => {
  const logs = await ban.guild.fetchAuditLogs({
    type: AuditLogEvent.MemberBanAdd,
    limit: 1
  });

  const entry = logs.entries.first();
  if (!entry) return;

  const count = track(entry.executor.id, "MEMBER_BAN");
  if (count >= LIMITS.MEMBER_BAN) {
    punish(ban.guild, entry.executor.id, "Mass Banning (Nuker)");
  }
});

client.on("guildMemberRemove", async member => {
  const logs = await member.guild.fetchAuditLogs({
    type: AuditLogEvent.MemberKick,
    limit: 1
  });

  const entry = logs.entries.first();
  if (!entry) return;

  if (entry.target.id !== member.id) return;

  const count = track(entry.executor.id, "MEMBER_KICK");
  if (count >= LIMITS.MEMBER_KICK) {
    punish(member.guild, entry.executor.id, "Mass Kicking (Nuker)");
  }
});

client.once("ready", () => {
  console.log(`🛡️ Anti-Nuke Bot Online as ${client.user.tag}`);
});

client.login(TOKEN);
