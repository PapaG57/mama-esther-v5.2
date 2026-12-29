import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const Donation = sequelize.define('Donation', {
  nomDonateur: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  email: {
    type: DataTypes.STRING,
    validate: {
      isEmail: true,
    },
  },
  montant: {
    type: DataTypes.FLOAT,
    allowNull: false,
  },
  montantBrut: {
    type: DataTypes.FLOAT,
    allowNull: true,
  },
  contributionPlateforme: {
    type: DataTypes.FLOAT,
    allowNull: false,
    defaultValue: 0,
  },
  frais: {
    type: DataTypes.FLOAT,
    allowNull: false,
    defaultValue: 0,
  },
  montantNet: {
    type: DataTypes.FLOAT,
    allowNull: true,
  },
  typePaiement: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  payloadBrut: {
    type: DataTypes.JSONB,
    allowNull: true,
  },
  montantBrutCents: {
    type: DataTypes.BIGINT,
    allowNull: true,
  },
  contributionCents: {
    type: DataTypes.BIGINT,
    allowNull: true,
  },
  fraisCents: {
    type: DataTypes.BIGINT,
    allowNull: true,
  },
  montantNetCents: {
    type: DataTypes.BIGINT,
    allowNull: true,
  },
  source: {
    type: DataTypes.STRING,
    allowNull: true,
    defaultValue: 'HelloAsso',
  },
  commentaires: {
    type: DataTypes.TEXT,
  },
  campagne: {
    type: DataTypes.STRING,
  },
  admin: {
    type: DataTypes.STRING,
  },
  date: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
}, {
  tableName: 'donations',
  timestamps: false,
});

export default Donation;
