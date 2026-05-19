const { Client, GatewayIntentBits, EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, PermissionsBitField } = require('discord.js');
const fetch = require('node-fetch');
require('dotenv').config();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
  ]
});

// ─── CONFIG ───────────────────────────────────────────────────────────────────
const CONFIG = {
  DISCORD_TOKEN: process.env.DISCORD_TOKEN,
  TEBEX_SECRET: process.env.TEBEX_SECRET,       // Tebex Secret Key (Creator Panel → API)
  ROLE_ID: process.env.ROLE_ID,                  // Discord Rollen-ID die vergeben wird
  CLAIMED_LOG_CHANNEL: process.env.LOG_CHANNEL_ID, // Optional: Channel für Logs
};
// ──────────────────────────────────────────────────────────────────────────────

// In-memory Set um doppeltes Claimen zu verhindern (bei Neustart zurückgesetzt)
// Für Persistenz: nutze eine SQLite/JSON Datei (siehe SETUP.md)
const claimedTransactions = new Set();

client.once('ready', () => {
  console.log(`✅ Bot eingeloggt als ${client.user.tag}`);
  console.log(`📦 Tebex Secret: ${CONFIG.TEBEX_SECRET ? 'Gesetzt ✓' : 'FEHLT ✗'}`);
  console.log(`🎭 Rollen-ID: ${CONFIG.ROLE_ID ? 'Gesetzt ✓' : 'FEHLT ✗'}`);
});

// ─── SLASH COMMANDS ───────────────────────────────────────────────────────────
client.on('interactionCreate', async (interaction) => {

  // /setup-embed Command
  if (interaction.isChatInputCommand() && interaction.commandName === 'setup-embed') {
    if (!interaction.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return interaction.reply({ content: '❌ Nur Admins können diesen Command nutzen.', ephemeral: true });
    }

    const embed = new EmbedBuilder()
      .setTitle('🎁 Tebex Käufer • Rolle claimen')
      .setDescription(
        '> Du hast im Shop eingekauft und möchtest deine Rolle erhalten?\n\n' +
        '**So funktioniert es:**\n' +
        '1. Klicke auf den Button unten\n' +
        '2. Gib deine **Transaktions-ID** ein (z.B. `tbx-XXXX`)\n' +
        '3. Deine Rolle wird automatisch vergeben\n\n' +
        '📌 Die Transaktions-ID findest du in der Bestätigungs-E-Mail von Tebex.'
      )
      .setColor(0xF97316)
      .setThumbnail(interaction.guild.iconURL({ dynamic: true }))
      .setFooter({ text: 'Jede Transaktions-ID kann nur einmal verwendet werden.' })
      .setTimestamp();

    const button = new ButtonBuilder()
      .setCustomId('claim_role')
      .setLabel('Rolle claimen')
      .setEmoji('🎫')
      .setStyle(ButtonStyle.Primary);

    const row = new ActionRowBuilder().addComponents(button);

    await interaction.channel.send({ embeds: [embed], components: [row] });
    await interaction.reply({ content: '✅ Embed wurde gepostet!', ephemeral: true });
  }

  // Button Klick → Modal öffnen
  if (interaction.isButton() && interaction.customId === 'claim_role') {
    const modal = new ModalBuilder()
      .setCustomId('transaction_modal')
      .setTitle('Transaktions-ID eingeben');

    const txInput = new TextInputBuilder()
      .setCustomId('transaction_id')
      .setLabel('Deine Tebex Transaktions-ID')
      .setPlaceholder('z.B. tbx-xxxxxxxxxxxxxxxx')
      .setStyle(TextInputStyle.Short)
      .setRequired(true)
      .setMinLength(5)
      .setMaxLength(64);

    modal.addComponents(new ActionRowBuilder().addComponents(txInput));
    await interaction.showModal(modal);
  }

  // Modal Submit → Tebex prüfen & Rolle vergeben
  if (interaction.isModalSubmit() && interaction.customId === 'transaction_modal') {
    await interaction.deferReply({ ephemeral: true });

    const txId = interaction.fields.getTextInputValue('transaction_id').trim();

    // Doppeltes Claimen verhindern
    if (claimedTransactions.has(txId.toLowerCase())) {
      return interaction.editReply({
        content: '❌ Diese Transaktions-ID wurde bereits verwendet.',
      });
    }

    // Prüfen ob User Rolle bereits hat
    const member = interaction.member;
    if (member.roles.cache.has(CONFIG.ROLE_ID)) {
      return interaction.editReply({
        content: '⚠️ Du hast diese Rolle bereits.',
      });
    }

    // Tebex API prüfen
    let paymentData;
    try {
      paymentData = await verifyTebexPayment(txId);
    } catch (err) {
      console.error('Tebex API Fehler:', err.message);
      return interaction.editReply({
        content: `❌ Fehler bei der Überprüfung: \`${err.message}\`\nBitte kontaktiere einen Admin.`,
      });
    }

    if (!paymentData) {
      return interaction.editReply({
        content: '❌ Keine Transaktion mit dieser ID gefunden.\nBitte prüfe deine Transaktions-ID und versuche es erneut.',
      });
    }

    // Rolle vergeben
    try {
      await member.roles.add(CONFIG.ROLE_ID);
      claimedTransactions.add(txId.toLowerCase());

      // Erfolgs-Embed
      const successEmbed = new EmbedBuilder()
        .setTitle('✅ Rolle erfolgreich vergeben!')
        .setDescription(`Du hast erfolgreich deine Käufer-Rolle erhalten!`)
        .addFields(
          { name: 'Transaktions-ID', value: `\`${txId}\``, inline: true },
          { name: 'Paket', value: paymentData.packageName || 'Unbekannt', inline: true },
        )
        .setColor(0x22C55E)
        .setTimestamp();

      await interaction.editReply({ embeds: [successEmbed] });

      // Log in Channel
      if (CONFIG.CLAIMED_LOG_CHANNEL) {
        const logChannel = interaction.guild.channels.cache.get(CONFIG.CLAIMED_LOG_CHANNEL);
        if (logChannel) {
          const logEmbed = new EmbedBuilder()
            .setTitle('📋 Rolle geclaimed')
            .addFields(
              { name: 'User', value: `${member.user.tag} (${member.user.id})`, inline: true },
              { name: 'Transaktions-ID', value: `\`${txId}\``, inline: true },
              { name: 'Paket', value: paymentData.packageName || 'Unbekannt', inline: true },
            )
            .setColor(0x3B82F6)
            .setTimestamp();
          logChannel.send({ embeds: [logEmbed] });
        }
      }

    } catch (err) {
      console.error('Fehler beim Vergeben der Rolle:', err);
      return interaction.editReply({
        content: '❌ Konnte die Rolle nicht vergeben. Bitte prüfe meine Bot-Berechtigungen.',
      });
    }
  }
});

// ─── TEBEX API ────────────────────────────────────────────────────────────────
async function verifyTebexPayment(transactionId) {
  const url = `https://plugin.tebex.io/payments/${encodeURIComponent(transactionId)}`;

  const response = await fetch(url, {
    headers: {
      'X-Tebex-Secret': CONFIG.TEBEX_SECRET,
      'Content-Type': 'application/json',
    },
  });

  if (response.status === 404) return null;

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Tebex API ${response.status}: ${body}`);
  }

  const data = await response.json();

  // Nur abgeschlossene Zahlungen akzeptieren
  if (data.status !== 'complete') {
    throw new Error(`Transaktion hat Status "${data.status}" – nur "complete" wird akzeptiert.`);
  }

  return {
    packageName: data.packages?.[0]?.name || 'Unbekannt',
    status: data.status,
  };
}

client.login(CONFIG.DISCORD_TOKEN);
