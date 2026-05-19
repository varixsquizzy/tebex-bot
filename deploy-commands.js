const { REST, Routes, SlashCommandBuilder } = require('discord.js');
require('dotenv').config();

const commands = [
  new SlashCommandBuilder()
    .setName('setup-embed')
    .setDescription('Postet das Tebex Rolle-Claimen Embed in diesen Channel')
    .setDefaultMemberPermissions(0x8) // Administrator only
    .toJSON(),
];

const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

(async () => {
  try {
    console.log('⏳ Registriere Slash Commands...');
    await rest.put(
      Routes.applicationCommands(process.env.CLIENT_ID),
      { body: commands },
    );
    console.log('✅ Slash Commands erfolgreich registriert!');
  } catch (error) {
    console.error(error);
  }
})();
