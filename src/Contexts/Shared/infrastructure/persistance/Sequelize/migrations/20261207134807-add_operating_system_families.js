'use strict';

const FAMILIES_TABLE = 'operating_systems'
const VERSIONS_TABLE = 'operating_system_versions'


/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction()
    try {
      await queryInterface.createTable(
        FAMILIES_TABLE,
        {
          id: {
            type: Sequelize.STRING(50),
            primaryKey: true,
            allowNull: false
          },
          name: {
            type: Sequelize.STRING(100),
            allowNull: false,
            unique: true
          }
        },
        { transaction }
      )
      // 1. Insertar familias base
      const baseFamilies = [
        { id: 'windows-11', name: 'Windows 11' },
        { id: 'windows-10', name: 'Windows 10' },
        { id: 'windows-8-1', name: 'Windows 8.1' },
        { id: 'windows-8', name: 'Windows 8' },
        { id: 'windows-7', name: 'Windows 7' },
        { id: 'windows-vista', name: 'Windows Vista' },
        { id: 'windows-xp', name: 'Windows XP' },
        { id: 'windows-server-2003', name: 'Windows Server 2003' },
        { id: 'windows-server-2008', name: 'Windows Server 2008' },
        { id: 'windows-server-2012', name: 'Windows Server 2012' },
        { id: 'windows-server-2016', name: 'Windows Server 2016' },
        { id: 'windows-server-2019', name: 'Windows Server 2019' },
        { id: 'windows-server-2022', name: 'Windows Server 2022' },
        { id: 'ubuntu', name: 'Ubuntu' },
        { id: 'debian', name: 'Debian' },
        { id: 'centos', name: 'CentOS' },
        { id: 'opensuse', name: 'OpenSUSE' },
        { id: 'rhel', name: 'Red Hat Enterprise Linux' },
        { id: 'macos', name: 'macOS' },
        { id: 'other', name: 'Otros' }
      ]
      await queryInterface.bulkInsert(FAMILIES_TABLE, baseFamilies, { transaction })
      // 2. Añadir FK nullable inicialmente a operating_system_versions
      await queryInterface.addColumn(
        VERSIONS_TABLE,
        'operating_system_id',
        {
          type: Sequelize.STRING(50),
          allowNull: true,
          references: { model: FAMILIES_TABLE, key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'RESTRICT'
        },
        { transaction }
      )
      // 3. Migrar registros existentes por prefijo de nombre
      const mappings = [
        ['windows-11', 'Windows 11%'],
        ['windows-10', 'Windows 10%'],
        ['windows-8-1', 'Windows 8.1%'],
        ['windows-8', 'Windows 8%'],
        ['windows-7', 'Windows 7%'],
        ['windows-vista', 'Windows Vista%'],
        ['windows-xp', 'Windows XP%'],
        ['windows-server-2003', 'Windows Server 2003%'],
        ['windows-server-2008', 'Windows Server 2008%'],
        ['windows-server-2012', 'Windows Server 2012%'],
        ['windows-server-2016', 'Windows Server 2016%'],
        ['windows-server-2019', 'Windows Server 2019%'],
        ['windows-server-2022', 'Windows Server 2022%'],
        ['ubuntu', 'Ubuntu%'],
        ['debian', 'Debian%'],
        ['centos', 'CentOS%'],
        ['opensuse', 'OpenSUSE%'],
        ['rhel', 'Red Hat%'],
        ['macos', 'macOS%']
      ]
      for (const [familyId, pattern] of mappings) {
        await queryInterface.sequelize.query(
          `UPDATE ${VERSIONS_TABLE} SET operating_system_id = :familyId WHERE name ILIKE :pattern AND operating_system_id IS NULL`,
          { replacements: { familyId, pattern }, transaction }
        )
      }
      // Fallback para cualquier otro SO existente
      await queryInterface.sequelize.query(
        `UPDATE ${VERSIONS_TABLE} SET operating_system_id = 'other' WHERE operating_system_id IS NULL`,
        { transaction }
      )
      // 4. Asegurar NOT NULL e índice una vez poblado
      await queryInterface.changeColumn(
        VERSIONS_TABLE,
        'operating_system_id',
        {
          type: Sequelize.STRING(50),
          allowNull: false,
          references: { model: FAMILIES_TABLE, key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'RESTRICT'
        },
        { transaction }
      )
      await queryInterface.addIndex(VERSIONS_TABLE, ['operating_system_id'], {
        name: 'idx_os_versions_family_id',
        transaction
      })
      await transaction.commit()
    } catch (error) {
      if (transaction) await transaction.rollback()
      throw error
    }
  },
  async down (queryInterface) {
    const transaction = await queryInterface.sequelize.transaction()
    try {
      await queryInterface.removeIndex(VERSIONS_TABLE, 'idx_os_versions_family_id', { transaction })
      await queryInterface.removeColumn(VERSIONS_TABLE, 'operating_system_id', { transaction })
      await queryInterface.dropTable(FAMILIES_TABLE, { transaction })
      await transaction.commit()
    } catch (error) {
      if (transaction) await transaction.rollback()
      throw error
    }
  }
}

