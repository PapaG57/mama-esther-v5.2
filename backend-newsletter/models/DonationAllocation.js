import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const DonationAllocation = sequelize.define("DonationAllocation", {
  year: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    allowNull: false,
  },
  text: {
    type: DataTypes.TEXT,
    allowNull: false,
    defaultValue: "",
  },
  allocations: {
    type: DataTypes.JSONB,
    allowNull: false,
    defaultValue: [],
  },
  updatedAt: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
  },
}, {
  tableName: "donation_allocations",
  timestamps: false,
});

export default DonationAllocation;
