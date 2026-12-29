// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Burnable} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title PyreToken ($PYRE)
/// @notice Hard-capped ERC-20 mining token for PYRE Protocol on Ink.
contract PyreToken is ERC20, ERC20Burnable, Ownable {
    uint256 public constant MAX_SUPPLY = 5_000_000 ether;

    address public minter;
    uint256 public totalMinted;
    uint256 public totalBurned;

    error OnlyMinter();
    error ZeroAddress();

    event MinterUpdated(address indexed newMinter);

    constructor(address initialOwner) ERC20("PYRE", "PYRE") Ownable(initialOwner) {}

    function setMinter(address newMinter) external onlyOwner {
        if (newMinter == address(0)) revert ZeroAddress();
        minter = newMinter;
        emit MinterUpdated(newMinter);
    }

    /// @notice Mints up to remaining MAX_SUPPLY without reverting if cap is reached.
    /// @return minted Actual amount minted.
    function mint(address to, uint256 amount) external returns (uint256 minted) {
        if (msg.sender != minter) revert OnlyMinter();
        uint256 remaining = MAX_SUPPLY - totalMinted;
        if (remaining == 0 || amount == 0) return 0;
        minted = amount > remaining ? remaining : amount;
        totalMinted += minted;
        _mint(to, minted);
    }

    function burn(uint256 value) public override {
        super.burn(value);
        totalBurned += value;
    }

    function burnFrom(address account, uint256 value) public override {
        super.burnFrom(account, value);
        totalBurned += value;
    }
}
