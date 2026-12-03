# Agents Documentation

This directory contains documentation for all agents used in the Flight Management System.

## Agent Types

### Core Agents
- **Flight Agent**: Handles flight operations, scheduling, and tracking
- **Booking Agent**: Manages passenger bookings and reservations
- **Crew Agent**: Manages crew assignments and scheduling
- **Airport Agent**: Handles airport operations and terminal management
- **Baggage Agent**: Tracks baggage handling and routing
- **Payment Agent**: Processes payments and billing
- **Reporting Agent**: Generates operational reports and analytics

### Support Agents
- **Notification Agent**: Sends notifications and alerts
- **Validation Agent**: Validates data integrity and business rules
- **Audit Agent**: Tracks system changes and compliance
- **Integration Agent**: Manages external system integrations

## Agent Communication

Agents communicate through a message bus using standardized protocols. Each agent exposes a well-defined API for inter-agent communication.

## Configuration

Agent configurations are stored in `.kilo/agents/` directory.